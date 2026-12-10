import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { SubscriptionsService } from './subscriptions.service';
import { SubscribeDto } from './dto/subscribe.dto';

@ApiTags('Subscriptions')
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private readonly svc: SubscriptionsService) {}

  @Public() @Get('plans/:isoCode')
  plans(@Param('isoCode') isoCode: string) {
    return this.svc.listPlansForCountry(isoCode.toUpperCase());
  }

  @ApiBearerAuth() @Post('checkout')
  checkout(@CurrentUser() u: AuthUser, @Body() dto: SubscribeDto) {
    return this.svc.checkout(u.id, dto.businessId, dto.planId);
  }

  @ApiBearerAuth() @Get('business/:businessId')
  mine(@CurrentUser() u: AuthUser, @Param('businessId') id: string) {
    return this.svc.getMySubscription(u.id, id);
  }

  @ApiBearerAuth() @Get('business/:businessId/invoices')
  invoices(@CurrentUser() u: AuthUser, @Param('businessId') id: string) {
    return this.svc.listInvoices(u.id, id);
  }
}
