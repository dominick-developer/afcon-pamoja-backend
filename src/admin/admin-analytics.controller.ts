// @ts-nocheck
import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { AdminAnalyticsService } from './admin-analytics.service';

@ApiTags('Admin — Analytics')
@ApiBearerAuth()
@Controller('admin/analytics')
@Roles('admin', 'super_admin', 'country_admin', 'football_editor', 'data_verifier', 'data_operator')
export class AdminAnalyticsController {
    constructor(private readonly service: AdminAnalyticsService) { }

    @Get('overview')
    overview() {
        return this.service.getOverview();
    }

    @Get('top-teams')
    topTeams(@Query('limit') limit?: string) {
        return this.service.getTopTeams(limit ? parseInt(limit) : 10);
    }

    @Get('user-growth')
    userGrowth(@Query('days') days?: string) {
        return this.service.getUserGrowth(days ? parseInt(days) : 30);
    }
}