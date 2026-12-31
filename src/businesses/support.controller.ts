import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { SupportService } from './support.service';

@ApiTags('Support')
@Controller('support')
export class SupportController {
    constructor(private readonly svc: SupportService) { }

    // ─── Public: Categories & Help Center ──────────────────────
    @Public() @Get('categories')
    categories() { return this.svc.listCategories(); }

    @Public() @Get('help/categories')
    helpCategories() { return this.svc.listHelpCategories(); }

    @Public() @Get('help/articles')
    helpArticles(@Query() q: any) { return this.svc.listHelpArticles(q); }

    @Public() @Get('help/articles/:idOrSlug')
    helpArticle(@Param('idOrSlug') id: string) { return this.svc.getHelpArticle(id); }

    @ApiBearerAuth() @Post('help/articles/:id/feedback')
    articleFeedback(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() body: { helpful: boolean; comment?: string }) {
        return this.svc.submitArticleFeedback(id, body.helpful, u.id, body.comment);
    }

    // ─── Public: System status ─────────────────────────────────
    @Public() @Get('system-status')
    systemStatus() { return this.svc.getSystemStatus(); }

    @Public() @Get('incidents')
    incidents(@Query() q: any) { return this.svc.listIncidents(q); }

    // ─── Feature requests ──────────────────────────────────────
    @Public() @Get('feature-requests')
    featureRequests(@Query() q: any) { return this.svc.listFeatureRequests(q); }

    @ApiBearerAuth() @Post('feature-requests')
    createFeatureRequest(@CurrentUser() u: AuthUser, @Body() body: any) {
        return this.svc.createFeatureRequest(u.id, body);
    }

    @ApiBearerAuth() @Post('feature-requests/:id/upvote')
    upvote(@CurrentUser() u: AuthUser, @Param('id') id: string) {
        return this.svc.upvoteFeatureRequest(u.id, id);
    }

    // ─── Tickets ───────────────────────────────────────────────
    @ApiBearerAuth() @Post('tickets')
    createTicket(@CurrentUser() u: AuthUser, @Body() body: any) {
        return this.svc.createTicket(u.id, body);
    }

    @ApiBearerAuth() @Get('tickets')
    myTickets(@CurrentUser() u: AuthUser, @Query() q: any) {
        return this.svc.listMyTickets(u.id, q);
    }

    @ApiBearerAuth() @Get('tickets/:id')
    ticket(@CurrentUser() u: AuthUser, @Param('id') id: string) {
        return this.svc.getTicket(u.id, id);
    }

    @ApiBearerAuth() @Post('tickets/:id/messages')
    addMessage(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() body: { body: string; isInternal?: boolean }) {
        return this.svc.addMessage(u.id, id, body.body, body.isInternal);
    }

    @ApiBearerAuth() @Post('tickets/:id/attachments')
    addAttachment(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() body: any) {
        return this.svc.addAttachment(u.id, id, body);
    }

    @ApiBearerAuth() @Post('tickets/:id/reopen')
    reopen(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() body: { reason?: string }) {
        return this.svc.reopenTicket(u.id, id, body.reason);
    }

    @ApiBearerAuth() @Post('tickets/:id/feedback')
    feedback(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() body: { rating: number; comment?: string }) {
        return this.svc.submitSatisfaction(u.id, id, body.rating, body.comment);
    }
}