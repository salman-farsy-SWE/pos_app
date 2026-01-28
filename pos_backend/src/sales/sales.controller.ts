import { Controller, Get, Post, Body, Query, ParseIntPipe } from '@nestjs/common';
import { SalesService } from './sales.service';
import { CreateSaleDto } from './dto/create-sale.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@Controller('sales')
export class SalesController {
    constructor(private readonly salesService: SalesService) { }

    @Post()
    async create(
        @CurrentUser() user: { userId: number; email: string },
        @Body() createSaleDto: CreateSaleDto,
    ) {
        const { sale, updatedProduct } = await this.salesService.createSale(user.email, createSaleDto);

        return {
            success: true,
            message: 'Sale completed successfully',
            data: {
                sale,
                product_updated: {
                    id: updatedProduct.id,
                    name: updatedProduct.name,
                    sku: updatedProduct.sku,
                    remaining_stock: updatedProduct.stock_quantity,
                },
            },
        };
    }

    @Get('orders')
    async getUserOrders(
        @CurrentUser() user: { userId: number; email: string },
        @Query('page', new ParseIntPipe({ optional: true })) page: number = 1,
        @Query('limit', new ParseIntPipe({ optional: true })) limit: number = 6,
    ) {
        const { data, total } = await this.salesService.getUserSales(user.email, page, limit);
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

        const { data, total } = await this.salesService.search(query, page, limit);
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

    @Get()
    async findAll(
        @Query('page', new ParseIntPipe({ optional: true })) page: number = 1,
        @Query('limit', new ParseIntPipe({ optional: true })) limit: number = 9,
    ) {
        const { data, total } = await this.salesService.getAllSales(page, limit);
        return {
            success: true,
            count: data.length,
            total,
            page,
            limit,
            data,
        };
    }
}
