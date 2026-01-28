import {
    Controller,
    Get,
    Post,
    Body,
    Patch,
    Param,
    Delete,
    Query,
    ParseIntPipe,
    HttpCode,
    HttpStatus
} from '@nestjs/common';
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { Public } from '../common/decorators/public.decorator';

@Controller('products')
export class ProductsController {
    constructor(private readonly productsService: ProductsService) { }

    @Get()
    @Public()
    async findAll(
        @Query('page', new ParseIntPipe({ optional: true })) page: number = 1,
        @Query('limit', new ParseIntPipe({ optional: true })) limit: number = 9,
    ) {
        const { data, total } = await this.productsService.findAll(page, limit);
        return {
            success: true,
            count: data.length,
            total,
            page,
            limit,
            data,
        };
    }

    @Get('search')
    @Public()
    async search(
        @Query('q') query: string,
        @Query('page', new ParseIntPipe({ optional: true })) page: number = 1,
        @Query('limit', new ParseIntPipe({ optional: true })) limit: number = 9,
    ) {
        if (!query) {
            return {
                success: true,
                count: 0,
                total: 0,
                data: [],
                message: 'Please provide a search query using ?q=...',
            };
        }

        const { data, total } = await this.productsService.search(query, page, limit);
        return {
            success: true,
            count: data.length,
            total,
            query,
            page,
            limit,
            data,
        };
    }

    @Get(':id')
    @Public()
    async findOne(@Param('id', ParseIntPipe) id: number) {
        const product = await this.productsService.findOne(id);
        return {
            success: true,
            data: product,
        };
    }

    @Post()
    async create(@Body() createProductDto: CreateProductDto) {
        const product = await this.productsService.create(createProductDto);
        return {
            success: true,
            message: 'Product created successfully',
            data: product,
        };
    }

    @Patch(':id')
    async update(
        @Param('id', ParseIntPipe) id: number,
        @Body() updateProductDto: UpdateProductDto,
    ) {
        const product = await this.productsService.update(id, updateProductDto);
        return {
            success: true,
            message: 'Product updated successfully',
            data: product,
        };
    }

    @Delete(':id')
    @HttpCode(HttpStatus.OK)
    async remove(@Param('id', ParseIntPipe) id: number) {
        await this.productsService.remove(id);
        return {
            success: true,
            message: 'Product deleted successfully',
        };
    }
}
