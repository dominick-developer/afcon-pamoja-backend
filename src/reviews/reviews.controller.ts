import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { ReviewsService } from './reviews.service';

@ApiTags('Reviews')
@ApiBearerAuth()
@Controller('businesses/me/reviews')
export class ReviewsController {
    constructor(private readonly svc: ReviewsService) { }

    @Get('overview')
    overview(@CurrentUser() u: AuthUser, @Query('businessId') businessId?: string) {
        return this.svc.getOverview(u.id, businessId);
    }

    @Get()
    list(@CurrentUser() u: AuthUser, @Query() q: any) {
        return this.svc.list(u.id, q.businessId, q);
    }

    @Get('analytics')
    analytics(@CurrentUser() u: AuthUser, @Query() q: any) {
        return this.svc.getAnalytics(u.id, q.businessId, q);
    }

    @Get(':id')
    getOne(@CurrentUser() u: AuthUser, @Param('id') id: string, @Query('businessId') businessId?: string) {
        return this.svc.getOne(u.id, id, businessId);
    }

    // Responses
    @Post(':id/response')
    reply(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() body: { content: string; businessId?: string }) {
        return this.svc.reply(u.id, id, body.content, body.businessId);
    }
    @Put(':id/response')
    updateReply(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() body: { content: string; businessId?: string }) {
        return this.svc.updateReply(u.id, id, body.content, body.businessId);
    }
    @Delete(':id/response')
    deleteReply(@CurrentUser() u: AuthUser, @Param('id') id: string, @Query('businessId') businessId?: string) {
        return this.svc.deleteReply(u.id, id, businessId);
    }

    // Reports
    @Post(':id/report')
    report(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() body: { reason: string; details?: string; businessId?: string }) {
        return this.svc.report(u.id, id, body, body.businessId);
    }

    // Appeals
    @Post(':id/appeal')
    appeal(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() body: { reason: string; businessId?: string }) {
        return this.svc.appeal(u.id, id, body.reason, body.businessId);
    }
}