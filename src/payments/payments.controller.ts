import {
  BadRequestException, Body, Controller, Get, Headers, Param, Post, Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { PaymentsService } from './payments.service';

@ApiTags('Payments')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly svc: PaymentsService) {}

  @ApiBearerAuth() @Get(':id')
  get(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    return this.svc.getPayment(u.id, id);
  }

  /** Dev only — simulates provider payment success */
  @ApiBearerAuth() @Post(':id/mock-pay')
  mockPay(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    return this.svc.simulateMockPaymentSuccess(id);
  }

  /**
   * Webhook — Section 30.
   * In production, Express must preserve rawBody for signature verification.
   * For dev with mock provider, we read req.body as raw text if possible.
   */
  @Public() @Post('webhooks/:provider')
  async webhook(
    @Param('provider') provider: string,
    @Headers('x-webhook-signature') signature: string,
    @Body() payload: any,
    @Req() req: Request,
  ) {
    if (!signature) throw new BadRequestException('Missing signature');
    const rawBody = JSON.stringify(payload); // mock: use JSON string
    const eventId = payload.eventId ?? payload.id;
    const eventType = payload.eventType ?? payload.type ?? 'unknown';
    if (!eventId) throw new BadRequestException('Missing eventId');

    return this.svc.handleWebhook(provider, eventId, eventType, rawBody, signature, payload);
  }
}
