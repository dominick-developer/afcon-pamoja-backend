import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { SupportService } from './support.service';

@ApiTags('Support Admin')
@ApiBearerAuth()
@Controller('admin/support')
@Roles('admin', 'country_admin', 'super_admin')
export class SupportAdminController {
    constructor(private readonly svc: SupportService) { }

    @Get('tickets')
    allTickets(@Query() q: any) { return this.svc.listAllTickets(q); }

    @Get('tickets/:id')
    ticket(@CurrentUser() u: AuthUser, @Param('id') id: string) {
        return this.svc.getTicket(u.id, id);
    }

    @Post('tickets/:id/assign')
    assign(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() body: { agentId: string }) {
        return this.svc.assignTicket(u.id, id, body.agentId);
    }

    @Patch('tickets/:id/status')
    updateStatus(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() body: { status: string; note?: string }) {
        return this.svc.updateTicketStatus(u.id, id, body.status, body.note);
    }

    @Post('tickets/:id/messages')
    addMessage(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() body: { body: string; isInternal?: boolean }) {
        return this.svc.addMessage(u.id, id, body.body, body.isInternal);
    }

    @Get('analytics')
    analytics() { return this.svc.getAnalytics(); }
}