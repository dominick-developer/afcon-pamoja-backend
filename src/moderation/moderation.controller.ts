import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ModerationService } from './moderation.service';

@ApiBearerAuth()
@ApiTags('Moderation')
@Controller('admin/moderation')
@Roles('moderator', 'country_admin', 'super_admin')
export class ModerationController {
  constructor(private readonly svc: ModerationService) {}

  @Get('reports')
  list(@Query('status') status?: string) { return this.svc.listReports(status); }

  @Patch('reports/:id/act')
  act(
    @CurrentUser() u: AuthUser,
    @Param('id') id: string,
    @Body() body: { action: string; notes?: string },
  ) { return this.svc.actOnReport(u.id, id, body.action, body.notes); }

  @Patch('reports/:id/dismiss')
  dismiss(
    @CurrentUser() u: AuthUser,
    @Param('id') id: string,
    @Body() body: { notes?: string },
  ) { return this.svc.dismissReport(u.id, id, body.notes); }
}
