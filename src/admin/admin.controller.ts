import {
  Body, Controller, Get, Headers, Ip, Param, Patch, Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AdminService } from './admin.service';
import { AdminOverviewService } from './admin-overview.service';
import {
  UpdateUserStatusDto, VerifyBusinessDto, UpdateSettingDto,
} from './dto/admin.dto';

@ApiBearerAuth()
@ApiTags('Admin')
@Controller('admin')
@Roles('admin', 'country_admin', 'super_admin')
export class AdminController {
  constructor(
    private readonly svc: AdminService,
    private readonly overview: AdminOverviewService,
  ) {}

  @Get('dashboard')
  dashboard() { return this.svc.getDashboard(); }

  @Get('overview/:module')
  overviewModule(@Param('module') module: string) {
    return this.overview.getOverview(module);
  }

  // ---- Users ----
  @Get('users')
  users(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @Query('status') status?: string,
  ) {
    return this.svc.listUsers({
      page: page ? parseInt(page) : 1,
      limit: limit ? parseInt(limit) : 20,
      search, status,
    });
  }

  @Patch('users/:id/status')
  updateUserStatus(
    @CurrentUser() u: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
    @Ip() ip: string,
    @Headers('user-agent') ua?: string,
  ) {
    return this.svc.updateUserStatus(u.id, id, dto.status, dto.reason, ip);
  }

  // ---- Businesses ----
  @Get('businesses')
  businesses(
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.svc.listBusinesses({
      status,
      page: page ? parseInt(page) : 1,
      limit: limit ? parseInt(limit) : 20,
    });
  }

  @Patch('businesses/:id/verification')
  verifyBusiness(
    @CurrentUser() u: AuthUser,
    @Param('id') id: string,
    @Body() dto: VerifyBusinessDto,
  ) {
    return this.svc.verifyBusiness(u.id, id, dto.status as any, dto.notes);
  }

  // ---- Reports (Section 40 acceptance: moderators can act) ----
  @Get('reports')
  reports(@Query('status') status?: string) {
    return this.svc.listReports({ status });
  }

  // ---- Audit ----
  @Get('audit-logs')
  auditLogs(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('actorId') actorId?: string,
    @Query('action') action?: string,
  ) {
    return this.svc.listAuditLogs({
      page: page ? parseInt(page) : 1,
      limit: limit ? parseInt(limit) : 50,
      actorId, action,
    });
  }

  // ---- Settings ----
  @Get('settings')
  settings() { return this.svc.listSettings(); }

  @Patch('settings/:key')
  updateSetting(
    @CurrentUser() u: AuthUser,
    @Param('key') key: string,
    @Body() dto: UpdateSettingDto,
  ) {
    return this.svc.updateSetting(u.id, key, dto.value);
  }
}
