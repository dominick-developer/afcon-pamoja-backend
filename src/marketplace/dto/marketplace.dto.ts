import { IsArray, IsInt, IsOptional, IsString, Min, ValidateNested, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';

export class AddToCartDto {
  @IsUUID() variantId: string;
  @IsInt() @Min(1) quantity: number;
}

export class UpdateCartItemDto {
  @IsInt() @Min(1) quantity: number;
}

export class CheckoutItemDto {
  @IsUUID() variantId: string;
  @IsInt() @Min(1) quantity: number;
}

export class CreateOrderDto {
  @IsArray() @ValidateNested({ each: true }) @Type(() => CheckoutItemDto)
  items: CheckoutItemDto[];

  @IsOptional() @IsString() deliveryAddress?: string;
  @IsOptional() @IsString() notes?: string;
}

export class CreateProductDto {
  @IsString() name: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsString() sku: string;
  @IsString() variantName: string;
  @IsInt() @Min(0) priceMinor: number;
  @IsString() currency: string;
  @IsInt() @Min(0) initialStock: number;
}

export class UpdateInventoryDto {
  @IsInt() @Min(0) quantity: number;
}

export class UpdateOrderStatusDto {
  @IsString() status: string;
}
