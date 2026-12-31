import { Inject,  Body, Controller, Delete, Get, Param, Post, Query  } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { AnalyticsService } from './analytics.service';

@ApiTags('Analytics')
@ApiBearerAuth()
@Controller('businesses/me/analytics')
export class AnalyticsController {
    constructor(@Inject(AnalyticsService) private readonly svc: any) { }

    @Get('overview')
    overview(@CurrentUser() u: AuthUser, @Query() q: any) { return this.svc.getOverview(u.id, q.businessId, q); }

    @Get('sales')
    sales(@CurrentUser() u: AuthUser, @Query() q: any) { return this.svc.getSales(u.id, q.businessId, q); }

    @Get('orders')
    orders(@CurrentUser() u: AuthUser, @Query() q: any) { return this.svc.getOrders(u.id, q.businessId, q); }

    @Get('products')
    products(@CurrentUser() u: AuthUser, @Query() q: any) { return this.svc.getProducts(u.id, q.businessId, q); }

    @Get('customers')
    customers(@CurrentUser() u: AuthUser, @Query() q: any) { return this.svc.getCustomers(u.id, q.businessId, q); }

    @Get('marketing')
    marketing(@CurrentUser() u: AuthUser, @Query() q: any) { return this.svc.getMarketing(u.id, q.businessId, q); }

    @Get('traffic')
    traffic(@CurrentUser() u: AuthUser, @Query() q: any) { return this.svc.getTraffic(u.id, q.businessId, q); }

    @Get('revenue')
    revenue(@CurrentUser() u: AuthUser, @Query() q: any) { return this.svc.getRevenue(u.id, q.businessId, q); }

    @Get('inventory')
    inventory(@CurrentUser() u: AuthUser, @Query() q: any) { return this.svc.getInventory(u.id, q.businessId, q); }

    @Get('channels')
    channels(@CurrentUser() u: AuthUser, @Query() q: any) { return this.svc.getChannels(u.id, q.businessId, q); }

    @Get('branches')
    branches(@CurrentUser() u: AuthUser, @Query() q: any) { return this.svc.getBranches(u.id, q.businessId, q); }

    // Saved reports
    @Get('reports')
    listReports(@CurrentUser() u: AuthUser, @Query('businessId') businessId?: string) {
        return this.svc.listSavedReports(u.id, businessId);
    }
    @Post('reports')
    createReport(@CurrentUser() u: AuthUser, @Body() dto: any) {
        return this.svc.createSavedReport(u.id, dto);
    }
    @Delete('reports/:id')
    deleteReport(@CurrentUser() u: AuthUser, @Param('id') id: string, @Query('businessId') businessId?: string) {
        return this.svc.deleteSavedReport(u.id, id, businessId);
    }

    // Exports
    @Get('exports')
    listExports(@CurrentUser() u: AuthUser, @Query('businessId') businessId?: string) {
        return this.svc.listExports(u.id, businessId);
    }
    @Post('exports')
    createExport(@CurrentUser() u: AuthUser, @Body() dto: any) {
        return this.svc.createExport(u.id, dto);
    }
}