import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { InventoryService } from './inventory.service';

@ApiTags('Business Inventory')
@ApiBearerAuth()
@Controller('businesses/me/inventory')
export class InventoryController {
    constructor(private readonly svc: InventoryService) { }

    @Get('summary')
    summary(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string) {
        return this.svc.summary(u.id, businessId);
    }

    @Get()
    list(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Query() q: any) {
        return this.svc.list(u.id, businessId, q);
    }

    @Post('adjustments')
    adjust(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Body() dto: any) {
        return this.svc.adjust(u.id, businessId, dto);
    }

    @Get('movements')
    movements(
        @CurrentUser() u: AuthUser,
        @Query('businessId') businessId: string,
        @Query('variantId') variantId?: string,
    ) {
        return this.svc.movements(u.id, businessId, variantId);
    }

    @Get('low-stock')
    lowStock(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string) {
        return this.svc.lowStock(u.id, businessId);
    }
}