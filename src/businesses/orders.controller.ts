import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { OrdersService } from './orders.service';

@ApiTags('Business Orders')
@ApiBearerAuth()
@Controller('businesses/me/orders')
export class OrdersController {
    constructor(private readonly svc: OrdersService) { }

    @Get()
    list(@CurrentUser() u: AuthUser, @Query('businessId') b: string, @Query() q: any) {
        return this.svc.list(u.id, b, q);
    }

    @Get('source-analytics')
    sourceAnalytics(@CurrentUser() u: AuthUser, @Query('businessId') b: string) {
        return this.svc.sourceAnalytics(u.id, b);
    }

    @Get(':id')
    getOne(@CurrentUser() u: AuthUser, @Query('businessId') b: string, @Param('id') id: string) {
        return this.svc.getOne(u.id, b, id);
    }

    @Get(':id/timeline')
    timeline(@CurrentUser() u: AuthUser, @Query('businessId') b: string, @Param('id') id: string) {
        return this.svc.timeline(u.id, b, id);
    }

    @Post(':id/confirm')
    confirm(@CurrentUser() u: AuthUser, @Query('businessId') b: string, @Param('id') id: string) {
        return this.svc.confirm(u.id, b, id);
    }

    @Post(':id/reject')
    reject(
        @CurrentUser() u: AuthUser,
        @Query('businessId') b: string,
        @Param('id') id: string,
        @Body() dto: { reason: string },
    ) {
        return this.svc.reject(u.id, b, id, dto.reason);
    }

    @Post(':id/fulfillment')
    setFulfillment(
        @CurrentUser() u: AuthUser,
        @Query('businessId') b: string,
        @Param('id') id: string,
        @Body() dto: any,
    ) {
        return this.svc.setFulfillment(u.id, b, id, dto);
    }

    @Patch(':id/status')
    updateStatus(
        @CurrentUser() u: AuthUser,
        @Query('businessId') b: string,
        @Param('id') id: string,
        @Body() dto: { status: string; note?: string },
    ) {
        return this.svc.updateStatus(u.id, b, id, dto.status, dto.note);
    }
}