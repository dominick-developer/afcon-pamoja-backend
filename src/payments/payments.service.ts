import {
  BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException, ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { MockPaymentProvider } from './providers/mock.provider';

function mockPaymentsEnabled(): boolean {
  const configured = process.env.PAYMENTS_MOCK_ENABLED;
  return configured === undefined ? process.env.NODE_ENV !== 'production' : configured === 'true';
}

interface InitInput {
  userId?: string;
  businessId?: string;
  purpose: 'SUBSCRIPTION' | 'ORDER' | 'OTHER';
  referenceId: string;
  amountMinor: bigint;
  currencyCode: string;
  description: string;
}

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mockProvider: MockPaymentProvider,
  ) {}

  async initializePayment(input: InitInput) {
    if (!mockPaymentsEnabled()) {
      throw new ServiceUnavailableException('Mock payments are disabled; configure a payment provider or explicitly enable PAYMENTS_MOCK_ENABLED');
    }
    const idempotencyKey = `init:${input.referenceId}`;

    // Idempotency: if a PENDING/SUCCESS tx already exists for this reference, return it
    const existing = await this.prisma.paymentTransaction.findFirst({
      where: { referenceId: input.referenceId, status: { in: ['PENDING', 'PAID'] } },
      orderBy: { createdAt: 'desc' },
    });
    if (existing) {
      return {
        paymentId: existing.id,
        providerReference: existing.providerReference,
        checkoutUrl: undefined,
        status: existing.status,
      };
    }

    const init = await this.mockProvider.initializePayment({
      amountMinor: input.amountMinor,
      currency: input.currencyCode,
      reference: input.referenceId,
      customerReference: input.userId ?? 'anon',
      description: input.description,
      idempotencyKey,
    });

    const tx = await this.prisma.paymentTransaction.create({
      data: {
        userId: input.userId,
        businessId: input.businessId,
        purpose: input.purpose,
        referenceId: input.referenceId,
        amountMinor: input.amountMinor,
        currencyCode: input.currencyCode,
        provider: this.mockProvider.name,
        providerReference: init.providerReference,
        status: 'PENDING',
      },
    });

    return {
      paymentId: tx.id,
      providerReference: init.providerReference,
      checkoutUrl: init.checkoutUrl,
      status: tx.status,
    };
  }

  /**
   * Simulated payment success endpoint — dev only.
   * In production, the provider calls the webhook below instead.
   * Both paths converge on `processSuccessfulPayment`, which is idempotent.
   */
  async simulateMockPaymentSuccess(paymentId: string, userId: string) {
    if (!mockPaymentsEnabled()) throw new ServiceUnavailableException('Mock payments are disabled');
    const tx = await this.prisma.paymentTransaction.findUnique({ where: { id: paymentId } });
    if (!tx) throw new NotFoundException('Transaction not found');
    if (tx.userId !== userId) throw new ForbiddenException('You cannot complete another user\'s payment');
    if (tx.status === 'PAID') {
      return { alreadyProcessed: true, transactionId: tx.id };
    }

    const verification = await this.mockProvider.verifyPayment(tx.providerReference);
    if (verification.status !== 'success') {
      await this.prisma.paymentTransaction.update({
        where: { id: tx.id },
        data: { status: 'FAILED', failureReason: verification.failureReason ?? 'Provider declined' },
      });
      throw new BadRequestException('Payment failed at provider');
    }

    // Amount match check (Section 30: never trust client-reported amount)
    if (verification.amountMinor !== tx.amountMinor) {
      await this.prisma.paymentTransaction.update({
        where: { id: tx.id },
        data: { status: 'FAILED', failureReason: 'Amount mismatch' },
      });
      throw new BadRequestException('Amount mismatch');
    }

    await this.processSuccessfulPayment(tx.id, verification.paidAt ?? new Date());
    return { alreadyProcessed: false, transactionId: tx.id };
  }

  /**
   * Idempotent processing (Rule 8, Rule 11).
   * Marks tx SUCCESS, invoice PAID, and activates subscription.
   */
  async processSuccessfulPayment(paymentTxId: string, paidAt: Date) {
    await this.prisma.$transaction(async (tx) => {
      const payment = await tx.paymentTransaction.findUnique({ where: { id: paymentTxId } });
      if (!payment) throw new NotFoundException('Payment not found');
      if (payment.status === 'PAID') {
        this.logger.log(`Payment ${payment.id} already SUCCESS — idempotent skip`);
        return;
      }

      // Atomically claim the payment transition so concurrent webhook events
      // cannot both execute the downstream invoice/subscription side effects.
      const paymentClaim = await tx.paymentTransaction.updateMany({
        where: { id: payment.id, status: { not: 'PAID' } },
        data: { status: 'PAID', paidAt },
      });
      if (paymentClaim.count === 0) {
        this.logger.log(`Payment ${payment.id} was processed concurrently — idempotent skip`);
        return;
      }

      // If subscription invoice → activate
      if (payment.purpose === 'SUBSCRIPTION') {
        const invoice = await tx.subscriptionInvoice.findUnique({
          where: { id: payment.referenceId },
          include: { subscription: { include: { plan: true } } },
        });
        if (!invoice) throw new NotFoundException('Invoice not found');
        if (invoice.status === 'PAID') {
          this.logger.log(`Invoice ${invoice.id} already PAID — idempotent skip`);
          return;
        }

        const invoiceClaim = await tx.subscriptionInvoice.updateMany({
          where: { id: invoice.id, status: { not: 'PAID' } },
          data: { status: 'PAID', paidAt },
        });
        if (invoiceClaim.count === 0) {
          this.logger.log(`Invoice ${invoice.id} was processed concurrently — idempotent skip`);
          return;
        }

        const now = new Date();
        const endAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days
        await tx.businessSubscription.update({
          where: { id: invoice.subscriptionId },
          data: { status: 'ACTIVE', startAt: now, endAt },
        });

        // Cancel any other ACTIVE subscriptions for this business
        await tx.businessSubscription.updateMany({
          where: {
            businessId: invoice.subscription.businessId,
            id: { not: invoice.subscriptionId },
            status: { in: ['ACTIVE', 'PENDING'] },
          },
          data: { status: 'CANCELLED', endAt: now },
        });
      }
    });
  }

  /**
   * Webhook handler — Section 30 security:
   *  - Verify signature
   *  - Reject duplicate event_id (idempotency)
   *  - Reconcile against provider
   */
  async handleWebhook(provider: string, eventId: string, eventType: string, rawBody: string, signature: string, payload: any) {
    if (provider === 'mock' && !mockPaymentsEnabled()) throw new ServiceUnavailableException('Mock payments are disabled');
    // 1. Verify signature
    if (provider !== 'mock') {
      throw new BadRequestException('Unknown provider');
    }
    if (!this.mockProvider.verifyWebhookSignature(rawBody, signature)) {
      throw new BadRequestException('Invalid webhook signature');
    }

    // 2. Idempotency: unique (provider, event_id)
    try {
      await this.prisma.paymentWebhookEvent.create({
        data: {
          provider, eventId, eventType,
          payload,
          status: 'received',
        },
      });
    } catch (e: any) {
      if (e.code === 'P2002') {
        this.logger.warn(`Duplicate webhook ${provider}:${eventId} — ignoring`);
        return { received: true, duplicate: true };
      }
      throw e;
    }

    // 3. Reconcile
    try {
      const providerReference = payload.providerReference;
      const tx = await this.prisma.paymentTransaction.findFirst({
        where: { providerReference, provider },
      });
      if (!tx) {
        await this.prisma.paymentWebhookEvent.update({
          where: { provider_eventId: { provider, eventId } },
          data: { status: 'failed', processingNotes: 'Transaction not found', processedAt: new Date() },
        });
        return { received: true, processed: false };
      }

      if (eventType === 'payment.success') {
        await this.processSuccessfulPayment(tx.id, new Date(payload.paidAt ?? Date.now()));
      } else if (eventType === 'payment.failed') {
        await this.prisma.paymentTransaction.update({
          where: { id: tx.id },
          data: { status: 'FAILED', failureReason: payload.reason ?? 'Failed at provider' },
        });
      }

      await this.prisma.paymentWebhookEvent.update({
        where: { provider_eventId: { provider, eventId } },
        data: { status: 'processed', processedAt: new Date() },
      });
      return { received: true, processed: true };
    } catch (e: any) {
      await this.prisma.paymentWebhookEvent.update({
        where: { provider_eventId: { provider, eventId } },
        data: { status: 'failed', processingNotes: e.message, processedAt: new Date() },
      });
      throw e;
    }
  }

  async getPayment(userId: string, paymentId: string) {
    const tx = await this.prisma.paymentTransaction.findUnique({ where: { id: paymentId } });
    if (!tx) throw new NotFoundException();
    if (tx.userId !== userId) throw new BadRequestException('Not your payment');
    return {
      id: tx.id,
      purpose: tx.purpose,
      amountMinor: tx.amountMinor.toString(),
      currency: tx.currencyCode,
      status: tx.status,
      providerReference: tx.providerReference,
      paidAt: tx.paidAt,
    };
  }
}
