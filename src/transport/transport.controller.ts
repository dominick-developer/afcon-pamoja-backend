import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { TransportService } from './transport.service';
import { CreateTransportRequestDto } from './dto/transport.dto';

@ApiTags('Transport')
@Controller('transport')
export class TransportController {
  constructor(private readonly svc: TransportService) {}

  @Public() @Get('categories')
  categories() { return this.svc.listCategories(); }

  @Public() @Get('providers')
  providers(
    @Query('categoryId') categoryId?: string,
    @Query('search') search?: string,
  ) { return this.svc.listProviders({ categoryId, search }); }

  @Public() @Get('providers/:id')
  provider(@Param('id') id: string) { return this.svc.getProvider(id); }

  @ApiBearerAuth() @Post('requests')
  create(@CurrentUser() u: AuthUser, @Body() dto: CreateTransportRequestDto) {
    return this.svc.createRequest(u.id, dto);
  }

  @ApiBearerAuth() @Get('requests/me')
  mine(@CurrentUser() u: AuthUser) { return this.svc.listMine(u.id); }

  @ApiBearerAuth() @Get('requests/:id')
  get(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    return this.svc.getRequest(u.id, id);
  }

  @ApiBearerAuth() @Patch('requests/:id/cancel')
  cancel(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    return this.svc.cancelMine(u.id, id);
  }
}

@ApiBearerAuth()
@ApiTags('Provider - Transport')
@Controller('provider/transport/requests')
export class ProviderTransportController {
  constructor(private readonly svc: TransportService) {}

  @Get(':businessId')
  list(@CurrentUser() u: AuthUser, @Param('businessId') b: string) {
    return this.svc.providerListRequests(u.id, b);
  }

  @Patch(':requestId/status')
  updateStatus(
    @CurrentUser() u: AuthUser,
    @Param('requestId') id: string,
    @Body() body: { status: string; quotedPriceMinor?: string },
  ) { return this.svc.providerUpdateStatus(u.id, id, body.status, body.quotedPriceMinor); }
}
