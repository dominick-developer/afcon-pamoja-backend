import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { TeamRepService } from './team-rep.service';
import { RejectApplicationDto } from './dto/team-rep.dto';

@ApiTags('Admin — Team Representatives')
@ApiBearerAuth()
@Controller('admin/team-representatives')
@Roles('admin', 'football_editor', 'country_admin', 'super_admin')
export class AdminTeamRepController {
    constructor(private readonly service: TeamRepService) { }

    @Get()
    list(@Query('status') status?: string) {
        return this.service.adminListApplications(status);
    }

    @Post(':id/approve')
    approve(@CurrentUser() u: AuthUser, @Param('id') id: string) {
        return this.service.adminApproveApplication(u.id, id);
    }

    @Post(':id/reject')
    reject(
        @CurrentUser() u: AuthUser,
        @Param('id') id: string,
        @Body() dto: RejectApplicationDto,
    ) {
        return this.service.adminRejectApplication(u.id, id, dto);
    }

    @Post(':id/suspend')
    suspend(@Param('id') id: string) {
        return this.service.adminSuspendRep(id);
    }
}

@ApiTags('Admin — Team Announcements')
@ApiBearerAuth()
@Controller('admin/team-announcements')
@Roles('admin', 'football_editor', 'country_admin', 'super_admin')
export class AdminTeamAnnouncementsController {
    constructor(private readonly service: TeamRepService) { }

    @Get()
    list(@Query('status') status?: string) {
        return this.service.adminListAnnouncements(status);
    }

    @Post(':id/approve')
    approve(@CurrentUser() u: AuthUser, @Param('id') id: string) {
        return this.service.adminApproveAnnouncement(u.id, id);
    }

    @Post(':id/reject')
    reject(
        @CurrentUser() u: AuthUser,
        @Param('id') id: string,
        @Body() dto: RejectApplicationDto,
    ) {
        return this.service.adminRejectAnnouncement(u.id, id, dto);
    }
}