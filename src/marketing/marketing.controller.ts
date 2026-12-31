import {
    Body, Controller, Delete, Get, Param, Patch, Post, Put, Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { MarketingService } from './marketing.service';

@ApiTags('Marketing')
@ApiBearerAuth()
@Controller('businesses/me/marketing')
export class MarketingController {
    constructor(private readonly svc: MarketingService) { }

    // Overview
    @Get('overview')
    overview(@CurrentUser() u: AuthUser, @Query('businessId') businessId?: string) {
        return this.svc.getOverview(u.id, businessId);
    }

    // Campaigns
    @Get('campaigns')
    listCampaigns(@CurrentUser() u: AuthUser, @Query() q: any) {
        return this.svc.listCampaigns(u.id, q.businessId, q);
    }
    @Post('campaigns')
    createCampaign(@CurrentUser() u: AuthUser, @Body() dto: any) {
        return this.svc.createCampaign(u.id, dto);
    }
    @Get('campaigns/:id')
    getCampaign(@CurrentUser() u: AuthUser, @Param('id') id: string, @Query('businessId') businessId?: string) {
        return this.svc.getCampaign(u.id, id, businessId);
    }
    @Put('campaigns/:id')
    updateCampaign(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: any, @Query('businessId') businessId?: string) {
        return this.svc.updateCampaign(u.id, id, dto, businessId);
    }
    @Delete('campaigns/:id')
    deleteCampaign(@CurrentUser() u: AuthUser, @Param('id') id: string, @Query('businessId') businessId?: string) {
        return this.svc.deleteCampaign(u.id, id, businessId);
    }
    @Patch('campaigns/:id/status')
    setStatus(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() body: { status: string }, @Query('businessId') businessId?: string) {
        return this.svc.setCampaignStatus(u.id, id, body.status, businessId);
    }
    @Get('campaigns/:id/performance')
    performance(@CurrentUser() u: AuthUser, @Param('id') id: string, @Query('businessId') businessId?: string) {
        return this.svc.getCampaignPerformance(u.id, id, businessId);
    }

    // Coupons
    @Get('coupons')
    listCoupons(@CurrentUser() u: AuthUser, @Query('businessId') businessId?: string) {
        return this.svc.listCoupons(u.id, businessId);
    }
    @Post('coupons')
    createCoupon(@CurrentUser() u: AuthUser, @Body() dto: any) {
        return this.svc.createCoupon(u.id, dto);
    }
    @Put('coupons/:id')
    updateCoupon(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: any, @Query('businessId') businessId?: string) {
        return this.svc.updateCoupon(u.id, id, dto, businessId);
    }
    @Delete('coupons/:id')
    deleteCoupon(@CurrentUser() u: AuthUser, @Param('id') id: string, @Query('businessId') businessId?: string) {
        return this.svc.deleteCoupon(u.id, id, businessId);
    }

    // Promotions
    @Get('promotions')
    listPromotions(@CurrentUser() u: AuthUser, @Query('businessId') businessId?: string) {
        return this.svc.listPromotions(u.id, businessId);
    }
    @Post('promotions')
    createPromotion(@CurrentUser() u: AuthUser, @Body() dto: any) {
        return this.svc.createPromotion(u.id, dto);
    }
    @Put('promotions/:id')
    updatePromotion(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: any, @Query('businessId') businessId?: string) {
        return this.svc.updatePromotion(u.id, id, dto, businessId);
    }
    @Delete('promotions/:id')
    deletePromotion(@CurrentUser() u: AuthUser, @Param('id') id: string, @Query('businessId') businessId?: string) {
        return this.svc.deletePromotion(u.id, id, businessId);
    }

    // Audiences
    @Get('audiences')
    listAudiences(@CurrentUser() u: AuthUser, @Query('businessId') businessId?: string) {
        return this.svc.listAudiences(u.id, businessId);
    }
    @Post('audiences')
    createAudience(@CurrentUser() u: AuthUser, @Body() dto: any) {
        return this.svc.createAudience(u.id, dto);
    }
    @Put('audiences/:id')
    updateAudience(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: any, @Query('businessId') businessId?: string) {
        return this.svc.updateAudience(u.id, id, dto, businessId);
    }
    @Delete('audiences/:id')
    deleteAudience(@CurrentUser() u: AuthUser, @Param('id') id: string, @Query('businessId') businessId?: string) {
        return this.svc.deleteAudience(u.id, id, businessId);
    }

    // Budgets
    @Get('budgets')
    listBudgets(@CurrentUser() u: AuthUser, @Query('businessId') businessId?: string) {
        return this.svc.listBudgets(u.id, businessId);
    }
    @Post('budgets')
    createBudget(@CurrentUser() u: AuthUser, @Body() dto: any) {
        return this.svc.createBudget(u.id, dto);
    }
    @Delete('budgets/:id')
    deleteBudget(@CurrentUser() u: AuthUser, @Param('id') id: string, @Query('businessId') businessId?: string) {
        return this.svc.deleteBudget(u.id, id, businessId);
    }

    // Settings
    @Get('settings')
    getSettings(@CurrentUser() u: AuthUser, @Query('businessId') businessId?: string) {
        return this.svc.getSettings(u.id, businessId);
    }
    @Put('settings')
    updateSettings(@CurrentUser() u: AuthUser, @Body() dto: any, @Query('businessId') businessId?: string) {
        return this.svc.updateSettings(u.id, dto, businessId);
    }
}