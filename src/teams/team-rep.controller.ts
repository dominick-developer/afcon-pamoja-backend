import {
    Body, Controller, Delete, Get, Param, Patch, Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { TeamRepService } from './team-rep.service';
import {
    ApplyTeamRepDto, InviteStaffDto, SubmitAnnouncementDto,
    UpdateStaffRoleDto,
} from './dto/team-rep.dto';

@ApiTags('Team Representative')
@ApiBearerAuth()
@Controller('team')
export class TeamRepController {
    constructor(private readonly service: TeamRepService) { }

    // ─── Applications ───

    @Post(':teamId/apply')
    apply(
        @CurrentUser() u: AuthUser,
        @Param('teamId') teamId: string,
        @Body() dto: ApplyTeamRepDto,
    ) {
        return this.service.applyAsOwner(u.id, teamId, dto);
    }

    @Get('my-applications')
    myApplications(@CurrentUser() u: AuthUser) {
        return this.service.myApplications(u.id);
    }

    // ─── My Team ───

    @Get('my/:teamId')
    getMyTeam(@CurrentUser() u: AuthUser, @Param('teamId') teamId: string) {
        return this.service.getMyTeam(u.id, teamId);
    }

    // ─── Announcements ───

    @Post('my/:teamId/announcements')
    submitAnnouncement(
        @CurrentUser() u: AuthUser,
        @Param('teamId') teamId: string,
        @Body() dto: SubmitAnnouncementDto,
    ) {
        return this.service.submitAnnouncement(u.id, teamId, dto);
    }

    @Get('my/:teamId/announcements')
    listAnnouncements(@CurrentUser() u: AuthUser, @Param('teamId') teamId: string) {
        return this.service.listAnnouncements(u.id, teamId);
    }

    // ─── Staff (owner only) ───

    @Get('my/:teamId/staff')
    listStaff(@CurrentUser() u: AuthUser, @Param('teamId') teamId: string) {
        return this.service.listStaff(u.id, teamId);
    }

    @Post('my/:teamId/staff')
    inviteStaff(
        @CurrentUser() u: AuthUser,
        @Param('teamId') teamId: string,
        @Body() dto: InviteStaffDto,
    ) {
        return this.service.inviteStaff(u.id, teamId, dto);
    }

    @Patch('my/:teamId/staff/:userId')
    updateStaffRole(
        @CurrentUser() u: AuthUser,
        @Param('teamId') teamId: string,
        @Param('userId') targetUserId: string,
        @Body() dto: UpdateStaffRoleDto,
    ) {
        return this.service.updateStaffRole(u.id, teamId, targetUserId, dto);
    }

    @Delete('my/:teamId/staff/:userId')
    removeStaff(
        @CurrentUser() u: AuthUser,
        @Param('teamId') teamId: string,
        @Param('userId') targetUserId: string,
    ) {
        return this.service.removeStaff(u.id, teamId, targetUserId);
    }
}