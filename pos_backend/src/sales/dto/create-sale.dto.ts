import { IsString, IsNotEmpty, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateSaleDto {
    @IsString()
    @IsNotEmpty()
    product_sku: string;

    @Type(() => Number)
    @IsInt()
    @Min(1)
    quantity: number = 1;
}
