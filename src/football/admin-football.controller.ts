import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AdminFootballService } from './admin-football.service';
import {
    CreateMatchDto, CreateMatchEventDto, CreateTeamDto,
    RejectChangeLogDto, UpdateMatchEventDto, UpdateMatchMetaDto,
    UpdateMatchStatusDto, UpdateScoreDto, UpdateTeamDto, VerifyTeamDto,
} from './dto/admin-football.dto';

@ApiTags('Admin — Football')
@ApiBearerAuth()
@Controller('admin/football')
export class AdminFootballController {
    constructor(private readonly service: AdminFootballService) { }

    @Post('teams')
    @Roles('admin', 'data_operator', 'football_editor', 'country_admin', 'super_admin')
    createTeam(@CurrentUser() u: AuthUser, @Body() dto: CreateTeamDto) {
        return this.service.createTeam(u.id, dto);
    }
    @Get('teams')
    @Roles('admin', 'data_operator', 'data_verifier', 'football_editor', 'country_admin', 'super_admin')
    listTeams(
        @Query('search') search?: string,
        @Query('teamType') teamType?: string,
        @Query('verificationStatus') verificationStatus?: string,
    ) {
        return this.service.listAdminTeams({ search, teamType, verificationStatus });
    } @Get('matches')
    @Roles('admin', 'data_operator', 'data_verifier', 'football_editor', 'country_admin', 'super_admin')
    listMatches(
        @Query('status') status?: string,
        @Query('dataStatus') dataStatus?: string,
        @Query('tournamentId') tournamentId?: string,
    ) {
        return this.service.listAdminMatches({ status, dataStatus, tournamentId });
    }
    @Patch('teams/:id')
    @Roles('admin', 'data_operator', 'football_editor', 'country_admin', 'super_admin')
    updateTeam(@Param('id') id: string, @Body() dto: UpdateTeamDto) {
        return this.service.updateTeam(id, dto);
    }

    @Patch('teams/:id/verify')
    @Roles('admin', 'data_verifier', 'football_editor', 'country_admin', 'super_admin')
    verifyTeam(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: VerifyTeamDto) {
        return this.service.verifyTeam(u.id, id, dto);
    }

    @Post('matches')
    @Roles('admin', 'data_operator', 'country_admin', 'super_admin')
    createMatch(@CurrentUser() u: AuthUser, @Body() dto: CreateMatchDto) {
        return this.service.createMatch(u.id, dto);
    }

    @Patch('matches/:id/meta')
    @Roles('admin', 'data_operator', 'country_admin', 'super_admin')
    updateMeta(@Param('id') id: string, @Body() dto: UpdateMatchMetaDto) {
        return this.service.updateMatchMeta(id, dto);
    }

    @Post('matches/:id/score')
    @Roles('admin', 'data_operator', 'country_admin', 'super_admin')
    submitScore(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: UpdateScoreDto) {
        return this.service.submitScoreChange(u.id, id, dto);
    }

    @Post('matches/:id/status')
    @Roles('admin', 'data_operator', 'country_admin', 'super_admin')
    submitStatus(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: UpdateMatchStatusDto) {
        return this.service.submitStatusChange(u.id, id, dto);
    }

    @Post('matches/:id/events')
    @Roles('admin', 'data_operator', 'country_admin', 'super_admin')
    submitEvent(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: CreateMatchEventDto) {
        return this.service.submitEventCreate(u.id, id, dto);
    }

    @Patch('matches/:id/events/:eid')
    @Roles('admin', 'data_operator', 'country_admin', 'super_admin')
    submitEventUpdate(
        @CurrentUser() u: AuthUser, @Param('id') id: string, @Param('eid') eid: string,
        @Body() dto: UpdateMatchEventDto,
    ) {
        return this.service.submitEventUpdate(u.id, id, eid, dto);
    }

    @Delete('matches/:id/events/:eid')
    @Roles('admin', 'data_operator', 'country_admin', 'super_admin')
    submitEventDelete(@CurrentUser() u: AuthUser, @Param('id') id: string, @Param('eid') eid: string) {
        return this.service.submitEventDelete(u.id, id, eid);
    }

    @Get('change-logs')
    @Roles('admin', 'data_verifier', 'football_editor', 'country_admin', 'super_admin')
    listChangeLogs(@Query('status') status?: string) {
        return this.service.listChangeLogs(status);
    }

    @Get('change-logs/:id')
    @Roles('admin', 'data_verifier', 'football_editor', 'country_admin', 'super_admin')
    getChangeLog(@Param('id') id: string) {
        return this.service.getChangeLog(id);
    }

    @Post('change-logs/:id/approve')
    @Roles('admin', 'data_verifier', 'football_editor', 'country_admin', 'super_admin')
    approve(@CurrentUser() u: AuthUser, @Param('id') id: string) {
        return this.service.approveChangeLog(u.id, id);
    }

    @Post('change-logs/:id/reject')
    @Roles('admin', 'data_verifier', 'football_editor', 'country_admin', 'super_admin')
    reject(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: RejectChangeLogDto) {
        return this.service.rejectChangeLog(u.id, id, dto);
    }
}