import { Injectable, NotFoundException, ConflictException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { Product } from '@prisma/client';

@Injectable()
export class ProductsService {
    private readonly logger = new Logger(ProductsService.name);
    private readonly CACHE_KEYS = {
        list: (page: number, limit: number) => `products:list:${page}:${limit}`,
        byId: (id: number) => `product:id:${id}`,
        search: (query: string, page: number, limit: number) => `products:search:${query.toLowerCase()}:${page}:${limit}`,
        recentSearches: 'products:recent_searches',
    };

    constructor(
        private prisma: PrismaService,
        private redis: RedisService,
    ) { }

    async findAll(page: number = 1, limit: number = 9): Promise<{ data: Product[]; total: number }> {
        const cacheKey = this.CACHE_KEYS.list(page, limit);
        const cached = await this.redis.get(cacheKey);

        if (cached) {
            this.logger.log(`Products list page ${page} limit ${limit} retrieved from cache`);
            return JSON.parse(cached);
        }

        const skip = (page - 1) * limit;

        const [data, total] = await Promise.all([
            this.prisma.product.findMany({
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
            }),
            this.prisma.product.count(),
        ]);

        const result = { data, total };

        await this.redis.set(cacheKey, JSON.stringify(result));
        this.logger.log(`Cached products list page ${page} limit ${limit}`);

        return result;
    }

    async findOne(id: number): Promise<Product> {
        const cacheKey = this.CACHE_KEYS.byId(id);

        const cached = await this.redis.get(cacheKey);
        if (cached) {
            this.logger.log(`Product ${id} retrieved from cache`);
            return JSON.parse(cached);
        }

        const product = await this.prisma.product.findUnique({
            where: { id },
        });

        if (!product) {
            throw new NotFoundException(`Product with ID ${id} not found`);
        }

        await this.redis.set(cacheKey, JSON.stringify(product));
        this.logger.log(`Cached product ${id}`);

        return product;
    }

    async findBySku(sku: string): Promise<Product | null> {
        return await this.prisma.product.findUnique({
            where: { sku },
        });
    }

    async create(createProductDto: CreateProductDto): Promise<Product> {
        const existing = await this.findBySku(createProductDto.sku);
        if (existing) {
            throw new ConflictException(`Product with SKU ${createProductDto.sku} already exists`);
        }

        const product = await this.prisma.product.create({
            data: createProductDto,
        });

        await this.redis.delPattern('products:list:*');
        await this.redis.delPattern('products:search:*');
        this.logger.log(`Created product and invalidated list and search caches`);

        return product;
    }

    async update(id: number, updateProductDto: UpdateProductDto): Promise<Product> {
        await this.findOne(id);

        if (updateProductDto.sku) {
            const existing = await this.findBySku(updateProductDto.sku);
            if (existing && existing.id !== id) {
                throw new ConflictException(`Product with SKU ${updateProductDto.sku} already exists`);
            }
        }

        const product = await this.prisma.product.update({
            where: { id },
            data: updateProductDto,
        });

        await this.redis.del(this.CACHE_KEYS.byId(id));
        await this.redis.delPattern('products:list:*');
        await this.redis.delPattern('products:search:*');
        this.logger.log(`Updated product ${id} and invalidated caches`);

        return product;
    }

    async remove(id: number): Promise<void> {
        await this.findOne(id);

        await this.prisma.product.delete({
            where: { id },
        });

        await this.redis.del(this.CACHE_KEYS.byId(id));
        await this.redis.delPattern('products:list:*');
        await this.redis.delPattern('products:search:*');
        this.logger.log(`Deleted product ${id} and invalidated caches`);
    }

    async search(query: string, page: number = 1, limit: number = 9): Promise<{ data: Product[]; total: number }> {
        const normalizedQuery = query.toLowerCase().trim();
        const cacheKey = this.CACHE_KEYS.search(normalizedQuery, page, limit);

        const cached = await this.redis.get(cacheKey);
        if (cached) {
            this.logger.log(`Product search for "${query}" page ${page} limit ${limit} retrieved from cache`);
            await this.redis.zadd(this.CACHE_KEYS.recentSearches, Date.now(), normalizedQuery);
            await this.redis.ztrim(this.CACHE_KEYS.recentSearches, 30);

            return JSON.parse(cached);
        }

        const skip = (page - 1) * limit;
        const where = {
            OR: [
                { name: { contains: normalizedQuery, mode: 'insensitive' as const } },
                { sku: { contains: normalizedQuery, mode: 'insensitive' as const } }
            ],
        };

        const [data, total] = await Promise.all([
            this.prisma.product.findMany({
                where,
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
            }),
            this.prisma.product.count({ where }),
        ]);

        const result = { data, total };

        await this.redis.set(cacheKey, JSON.stringify(result));

        await this.redis.zadd(this.CACHE_KEYS.recentSearches, Date.now(), normalizedQuery);
        await this.redis.ztrim(this.CACHE_KEYS.recentSearches, 30);

        this.logger.log(`Cached search results for "${query}" page ${page} limit ${limit}`);

        return result;
    }
}
