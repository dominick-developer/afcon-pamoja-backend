import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MarketplaceService } from './marketplace.service';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { CreateProductDto, UpdateInventoryDto, UpdateOrderStatusDto } from './dto/marketplace.dto';

@ApiBearerAuth()
@ApiTags('Seller')
@Controller('seller')
export class SellerController {
  constructor(private readonly svc: MarketplaceService) {}

  @Get('businesses')
  myBusinesses(@CurrentUser() u: AuthUser) { return this.svc.listMyBusinesses(u.id); }

  @Get('businesses/:businessId/products')
  products(@CurrentUser() u: AuthUser, @Param('businessId') b: string) {
    return this.svc.sellerListProducts(u.id, b);
  }

  @Post('businesses/:businessId/products')
  createProduct(@CurrentUser() u: AuthUser, @Param('businessId') b: string, @Body() dto: CreateProductDto) {
    return this.svc.sellerCreateProduct(u.id, b, dto);
  }

  @Patch('inventory/:variantId')
  updateInventory(@CurrentUser() u: AuthUser, @Param('variantId') v: string, @Body() dto: UpdateInventoryDto) {
    return this.svc.sellerUpdateInventory(u.id, v, dto.quantity);
  }

  @Get('businesses/:businessId/orders')
  orders(@CurrentUser() u: AuthUser, @Param('businessId') b: string) {
    return this.svc.sellerListOrders(u.id, b);
  }

  @Patch('orders/:orderId/status')
  updateStatus(@CurrentUser() u: AuthUser, @Param('orderId') o: string, @Body() dto: UpdateOrderStatusDto) {
    return this.svc.sellerUpdateOrderStatus(u.id, o, dto.status);
  }
}
