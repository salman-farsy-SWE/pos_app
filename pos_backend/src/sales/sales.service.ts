import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { CreateSaleDto } from './dto/create-sale.dto';
import { Sale, Product } from '@prisma/client';

@Injectable()
export class SalesService {
    private readonly logger = new Logger(SalesService.name);
    private readonly CACHE_KEYS = {
        listAll: (page: number, limit: number) => `sales:list:all:${page}:${limit}`,
        listUser: (email: string, page: number, limit: number) => `sales:list:user:${email.toLowerCase()}:${page}:${limit}`,
        search: (query: string, page: number, limit: number) => `sales:search:${query.toLowerCase()}:${page}:${limit}`,
        recentSearches: 'sales:recent_searches',
    };

    constructor(
        private prisma: PrismaService,
        private redis: RedisService,
    ) { }

    async createSale(userEmail: string, createSaleDto: CreateSaleDto): Promise<{ sale: Sale; updatedProduct: Product }> {
        const { product_sku, quantity } = createSaleDto;

        const result = await this.prisma.$transaction(async (tx) => {
            const product = await tx.product.findUnique({
                where: { sku: product_sku },
            });

            if (!product) {
                throw new BadRequestException(`Product with SKU ${product_sku} not found`);
            }

            if (product.stock_quantity < quantity) {
                throw new BadRequestException(
                    `Insufficient stock for product ${product.name}. Available: ${product.stock_quantity}, Requested: ${quantity}`
                );
            }

            const totalAmount = Number(product.price) * quantity;

            const sale = await tx.sale.create({
                data: {
                    user_email: userEmail,
                    product_name: product.name,
                    product_sku: product.sku,
                    product_price: product.price,
                    quantity,
                    total_amount: totalAmount,
                },
            });

            const updatedProduct = await tx.product.update({
                where: { sku: product_sku },
                data: {
                    stock_quantity: {
                        decrement: quantity,
                    },
                },
            });

            return { sale, updatedProduct };
        });

        await this.redis.del(`product:id:${result.updatedProduct.id}`);
        await this.redis.delPattern('products:list:*');
        await this.redis.delPattern('products:search:*');
        await this.redis.delPattern('sales:*');

        this.logger.log(
            `Sale created: User ${userEmail} purchased ${quantity}x ${result.sale.product_name}, remaining stock: ${result.updatedProduct.stock_quantity}`
        );

        return result;
    }

    async search(query: string, page: number = 1, limit: number = 9): Promise<{ data: Sale[]; total: number }> {
        const normalizedQuery = query.toLowerCase().trim();
        const cacheKey = this.CACHE_KEYS.search(normalizedQuery, page, limit);

        const cached = await this.redis.get(cacheKey);
        if (cached) {
            this.logger.log(`Sales search for "${query}" page ${page} limit ${limit} retrieved from cache`);
            await this.redis.zadd(this.CACHE_KEYS.recentSearches, Date.now(), normalizedQuery);
            await this.redis.ztrim(this.CACHE_KEYS.recentSearches, 30);

            return JSON.parse(cached);
        }

        const skip = (page - 1) * limit;
        const where = {
            OR: [
                { product_sku: { contains: query, mode: 'insensitive' as const } },
                { product_name: { contains: query, mode: 'insensitive' as const } },
                { user_email: { contains: query, mode: 'insensitive' as const } },
            ],
        };

        const [data, total] = await Promise.all([
            this.prisma.sale.findMany({
                where,
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
            }),
            this.prisma.sale.count({ where }),
        ]);

        const result = { data, total };

        await this.redis.set(cacheKey, JSON.stringify(result));

        await this.redis.zadd(this.CACHE_KEYS.recentSearches, Date.now(), normalizedQuery);
        await this.redis.ztrim(this.CACHE_KEYS.recentSearches, 30);

        this.logger.log(`Cached sales search results for "${query}" page ${page} limit ${limit}`);

        return result;
    }

    async getAllSales(page: number = 1, limit: number = 9): Promise<{ data: Sale[]; total: number }> {
        const cacheKey = this.CACHE_KEYS.listAll(page, limit);
        const cached = await this.redis.get(cacheKey);

        if (cached) {
            this.logger.log(`All sales list page ${page} limit ${limit} retrieved from cache`);
            return JSON.parse(cached);
        }

        const skip = (page - 1) * limit;

        const [data, total] = await Promise.all([
            this.prisma.sale.findMany({
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
            }),
            this.prisma.sale.count(),
        ]);

        const result = { data, total };

        await this.redis.set(cacheKey, JSON.stringify(result));
        this.logger.log(`Cached all sales list page ${page} limit ${limit}`);

        return result;
    }

    async getUserSales(userEmail: string, page: number = 1, limit: number = 6): Promise<{ data: Sale[]; total: number }> {
        const cacheKey = this.CACHE_KEYS.listUser(userEmail, page, limit);
        const cached = await this.redis.get(cacheKey);

        if (cached) {
            this.logger.log(`User sales list for ${userEmail} page ${page} limit ${limit} retrieved from cache`);
            return JSON.parse(cached);
        }

        const skip = (page - 1) * limit;

        const [data, total] = await Promise.all([
            this.prisma.sale.findMany({
                where: { user_email: userEmail },
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
            }),
            this.prisma.sale.count({
                where: { user_email: userEmail },
            }),
        ]);

        const result = { data, total };

        await this.redis.set(cacheKey, JSON.stringify(result));
        this.logger.log(`Cached user sales list for ${userEmail} page ${page} limit ${limit}`);

        return result;
    }
}
