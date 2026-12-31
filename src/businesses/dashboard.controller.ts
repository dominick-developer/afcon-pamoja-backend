import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { BusinessDashboardService } from './dashboard.service';

@ApiTags('Business Dashboard')
@ApiBearerAuth()
@Controller('businesses/me/dashboard')
export class BusinessDashboardController {
    constructor(private readonly svc: BusinessDashboardService) { }

    @Get('overview')
    overview(
        @CurrentUser() u: AuthUser,
        @Query('businessId') businessId: string,
        @Query('period') period?: string,
    ) {
        return this.svc.getOverview(u.id, businessId, period ?? 'week');
    }

    @Get('sales')
    sales(
        @CurrentUser() u: AuthUser,
        @Query('businessId') businessId: string,
        @Query('period') period?: string,
        @Query('from') from?: string,
        @Query('to') to?: string,
    ) {
        return this.svc.getSales(u.id, businessId, period ?? 'week', from, to);
    }

    @Get('orders')
    orders(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string) {
        return this.svc.getOrderStats(u.id, businessId);
    }

    @Get('recent-orders')
    recentOrders(
        @CurrentUser() u: AuthUser,
        @Query('businessId') businessId: string,
        @Query('limit') limit?: string,
    ) {
        return this.svc.getRecentOrders(u.id, businessId, limit ? parseInt(limit) : 5);
    }

    @Get('top-products')
    topProducts(
        @CurrentUser() u: AuthUser,
        @Query('businessId') businessId: string,
        @Query('limit') limit?: string,
    ) {
        return this.svc.getTopProducts(u.id, businessId, limit ? parseInt(limit) : 3);
    }

    @Get('insights')
    insights(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string) {
        return this.svc.getInsights(u.id, businessId);
    }

    @Get('activities')
    activities(
        @CurrentUser() u: AuthUser,
        @Query('businessId') businessId: string,
        @Query('limit') limit?: string,
    ) {
        return this.svc.getActivities(u.id, businessId, limit ? parseInt(limit) : 10);
    }

    @Get('notifications')
    notifications(
        @CurrentUser() u: AuthUser,
        @Query('limit') limit?: string,
    ) {
        return this.svc.getNotifications(u.id, limit ? parseInt(limit) : 5);
    }
}