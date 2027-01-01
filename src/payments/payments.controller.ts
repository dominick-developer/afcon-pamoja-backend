import {
  BadRequestException, Body, Controller, Get, Headers, Param, Post, Req, ForbiddenException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { ConfigService } from '@nestjs/config';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { PaymentsService } from './payments.service';

@ApiTags('Payments')
@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly svc: PaymentsService,
    private readonly config: ConfigService,
  ) {}

  @ApiBearerAuth() @Get(':id')
  get(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    return this.svc.getPayment(u.id, id);
  }

  /** Dev only — simulates provider payment success */
  @ApiBearerAuth() @Post(':id/mock-pay')
  mockPay(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    if (this.config.get<boolean>('payments.mockEnabled') !== true) {
      throw new ForbiddenException('Mock payments are disabled by configuration');
    }
    return this.svc.simulateMockPaymentSuccess(id, u.id);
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
    if (provider === 'mock' && this.config.get<boolean>('payments.mockEnabled') !== true) {
      throw new ForbiddenException('Mock payment webhooks are disabled by configuration');
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new BadRequestException('Invalid webhook payload');
    }
    if (!signature) throw new BadRequestException('Missing signature');
    const rawBodyBuffer = (req as Request & { rawBody?: Buffer }).rawBody;
    if (!rawBodyBuffer) throw new BadRequestException('Raw webhook body unavailable');
    const rawBody = rawBodyBuffer.toString('utf8');
    const eventId = payload.eventId ?? payload.id;
    const eventType = payload.eventType ?? payload.type ?? 'unknown';
    if (!eventId) throw new BadRequestException('Missing eventId');

    return this.svc.handleWebhook(provider, eventId, eventType, rawBody, signature, payload);
  }
}
