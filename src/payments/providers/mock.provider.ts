import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import {
  InitializePaymentInput, InitializePaymentResult,
  PaymentProvider, VerifyPaymentResult,
} from '../payment-provider.interface';

/**
 * MockPaymentProvider — dev/test only.
 * Simulates a provider by returning a "checkoutUrl" that the
 * Flutter app can open to simulate success. In production,
 * replace with MpesaTzProvider, MpesaKeProvider, MtnMomoUgProvider.
 */
@Injectable()
export class MockPaymentProvider implements PaymentProvider {
  readonly name = 'mock';
  private readonly logger = new Logger(MockPaymentProvider.name);
  private readonly webhookSecret = process.env.MOCK_PAYMENT_WEBHOOK_SECRET ?? 'dev_mock_secret';
  private readonly pendingStore = new Map<string, { amountMinor: bigint; currency: string; reference: string }>();

  async initializePayment(input: InitializePaymentInput): Promise<InitializePaymentResult> {
    const providerReference = `MOCK-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    this.pendingStore.set(providerReference, {
      amountMinor: input.amountMinor,
      currency: input.currency,
      reference: input.reference,
    });
    this.logger.log(`Mock init: ${providerReference} ${input.amountMinor} ${input.currency}`);
    return {
      providerReference,
      checkoutUrl: `mockpay://checkout/${providerReference}`,
      status: 'pending',
    };
  }

  async verifyPayment(providerReference: string): Promise<VerifyPaymentResult> {
    const record = this.pendingStore.get(providerReference);
    if (!record) {
      return { status: 'failed', failureReason: 'Unknown provider reference' };
    }
    // Mock: consider paid (in dev only). Real providers query their API.
    return {
      status: 'success',
      amountMinor: record.amountMinor,
      currency: record.currency,
      paidAt: new Date(),
    };
  }

  verifyWebhookSignature(rawBody: string, signature: string): boolean {
    const expected = crypto
      .createHmac('sha256', this.webhookSecret)
      .update(rawBody)
      .digest('hex');
    try {
      return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
    } catch {
      return false;
    }
  }

  // Helper for dev: simulate a webhook signature
  signPayload(rawBody: string): string {
    return crypto.createHmac('sha256', this.webhookSecret).update(rawBody).digest('hex');
  }
}
