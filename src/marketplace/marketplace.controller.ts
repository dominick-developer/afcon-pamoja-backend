import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MarketplaceService } from './marketplace.service';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import {
  AddToCartDto, UpdateCartItemDto, CreateOrderDto, CreateProductDto, UpdateInventoryDto, UpdateOrderStatusDto,
} from './dto/marketplace.dto';

@ApiTags('Marketplace')
@Controller('marketplace')
export class MarketplaceController {
  constructor(private readonly svc: MarketplaceService) {}

  @Public() @Get('categories')
  categories() { return this.svc.listCategories(); }

  @Public() @Get('products')
  products(
    @Query('search') search?: string,
    @Query('categoryId') categoryId?: string,
    @Query('businessId') businessId?: string,
  ) { return this.svc.listProducts({ search, categoryId, businessId }); }

  @Public() @Get('products/:id')
  product(@Param('id') id: string) { return this.svc.getProduct(id); }

  // Cart
  @ApiBearerAuth() @Get('cart')
  cart(@CurrentUser() u: AuthUser) { return this.svc.getCart(u.id); }

  @ApiBearerAuth() @Post('cart/items')
  addToCart(@CurrentUser() u: AuthUser, @Body() dto: AddToCartDto) {
    return this.svc.addToCart(u.id, dto.variantId, dto.quantity);
  }

  @ApiBearerAuth() @Patch('cart/items/:id')
  updateCartItem(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: UpdateCartItemDto) {
    return this.svc.updateCartItem(u.id, id, dto.quantity);
  }

  @ApiBearerAuth() @Delete('cart/items/:id')
  removeCartItem(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    return this.svc.removeCartItem(u.id, id);
  }

  @ApiBearerAuth() @Delete('cart')
  clearCart(@CurrentUser() u: AuthUser) { return this.svc.clearCart(u.id); }

  // Orders
  @ApiBearerAuth() @Post('orders')
  createOrder(@CurrentUser() u: AuthUser, @Body() dto: CreateOrderDto) {
    return this.svc.createOrder(u.id, dto);
  }

  @ApiBearerAuth() @Get('orders')
  myOrders(@CurrentUser() u: AuthUser) { return this.svc.listMyOrders(u.id); }

  @ApiBearerAuth() @Get('orders/:id')
  order(@CurrentUser() u: AuthUser, @Param('id') id: string) { return this.svc.getOrder(u.id, id); }
}
