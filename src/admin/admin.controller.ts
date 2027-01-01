import {
  Body, Controller, Get, Headers, Ip, Param, Patch, Query, Req, UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CountryScopeGuard } from '../common/guards/country-scope.guard';
import { AdminService } from './admin.service';
import { AdminOverviewService } from './admin-overview.service';
import {
  UpdateUserStatusDto, VerifyBusinessDto, UpdateSettingDto,
} from './dto/admin.dto';

@ApiBearerAuth()
@ApiTags('Admin')
@Controller('admin')
@Roles('admin', 'country_admin', 'super_admin')
@UseGuards(CountryScopeGuard)
export class AdminController {
  constructor(
    private readonly svc: AdminService,
    private readonly overview: AdminOverviewService,
  ) {}

  @Get('dashboard')
  dashboard(@Req() req: any) { return this.svc.getDashboard(req.allowedCountryIds); }

  @Get('overview/:module')
  @Roles('admin', 'super_admin')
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
    @Req() req?: any,
  ) {
    return this.svc.listUsers({
      page: page ? parseInt(page) : 1,
      limit: limit ? parseInt(limit) : 20,
      search, status, countryIds: req?.allowedCountryIds,
    });
  }

  @Patch('users/:id/status')
  updateUserStatus(
    @CurrentUser() u: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
    @Ip() ip: string,
    @Headers('user-agent') ua?: string,
    @Req() req?: any,
  ) {
    return this.svc.updateUserStatus(u.id, id, dto.status, dto.reason, ip, req?.allowedCountryIds);
  }

  // ---- Businesses ----
  @Get('businesses')
  businesses(
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Req() req?: any,
  ) {
    return this.svc.listBusinesses({
      status,
      page: page ? parseInt(page) : 1,
      limit: limit ? parseInt(limit) : 20,
      countryIds: req?.allowedCountryIds,
    });
  }

  @Patch('businesses/:id/verification')
  verifyBusiness(
    @CurrentUser() u: AuthUser,
    @Param('id') id: string,
    @Body() dto: VerifyBusinessDto,
    @Req() req?: any,
  ) {
    return this.svc.verifyBusiness(u.id, id, dto.status as any, dto.notes, req?.allowedCountryIds);
  }

  // ---- Reports (Section 40 acceptance: moderators can act) ----
  @Roles('admin', 'super_admin')
  @Get('reports')
  reports(@Query('status') status?: string) {
    return this.svc.listReports({ status });
  }

  // ---- Audit ----
  @Roles('admin', 'super_admin')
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
  @Roles('admin', 'super_admin')
  @Get('settings')
  settings() { return this.svc.listSettings(); }

  @Roles('admin', 'super_admin')
  @Patch('settings/:key')
  updateSetting(
    @CurrentUser() u: AuthUser,
    @Param('key') key: string,
    @Body() dto: UpdateSettingDto,
  ) {
    return this.svc.updateSetting(u.id, key, dto.value);
  }
}
