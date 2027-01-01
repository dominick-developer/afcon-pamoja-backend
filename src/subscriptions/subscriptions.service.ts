import {
  BadRequestException, ForbiddenException, Injectable, NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { PaymentsService } from '../payments/payments.service';

@Injectable()
export class SubscriptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
  ) {}

  /**
   * List plans for a country's currency (Section 34: country-specific pricing).
   */
  async listPlansForCountry(isoCode: string) {
    const country = await this.prisma.country.findUnique({ where: { isoCode }, include: { currency: true } });
    if (!country) throw new NotFoundException('Country not found');

    const plans = await this.prisma.subscriptionPlan.findMany({
      where: { currencyCode: country.currencyCode, isActive: true },
      orderBy: { price: 'asc' },
    });

    return plans.map((p) => ({
      id: p.id,
      name: p.name,
      priceMinor: String(BigInt(Math.round(Number(p.price) * (10 ** country.currency.decimalPlaces)))),
      price: p.price.toString(),
      currency: p.currencyCode,
      decimalPlaces: country.currency.decimalPlaces,
      billingPeriod: p.billingPeriod,
      features: p.features,
    }));
  }

  /**
   * Checkout for a business owner. Creates:
   *  - BusinessSubscription (PENDING)
   *  - SubscriptionInvoice (PENDING)
   *  - PaymentTransaction (PENDING)
   * Returns payment reference for the client.
   * Per Section 34 rule 2: plan activates only after confirmed payment.
   */
  async checkout(userId: string, businessId: string, planId: string) {
    const business = await this.prisma.business.findUnique({ where: { id: businessId } });
    if (!business) throw new NotFoundException('Business not found');
    if (business.ownerId !== userId) throw new ForbiddenException('Not your business');
    if (business.status !== 'VERIFIED') throw new BadRequestException('Business must be VERIFIED first (Rule 4)');

    const plan = await this.prisma.subscriptionPlan.findUnique({ where: { id: planId } });
    if (!plan) throw new NotFoundException('Plan not found');
    if (!plan.isActive) throw new BadRequestException('Plan is inactive');
    const businessCountry = await this.prisma.country.findUnique({
      where: { id: business.countryId },
      include: { currency: true },
    });
    if (!businessCountry || businessCountry.currencyCode !== plan.currencyCode) {
      throw new BadRequestException('This plan is not priced in the business country currency');
    }

    // Free plan: activate immediately
    if (Number(plan.price) === 0) {
      const now = new Date();
      const endAt = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
      const sub = await this.prisma.$transaction(async (tx) => {
        await tx.businessSubscription.updateMany({
          where: { businessId, status: { in: ['ACTIVE', 'PENDING'] } },
          data: { status: 'CANCELLED', endAt: now },
        });
        return tx.businessSubscription.create({
          data: { businessId, planId, status: 'ACTIVE', startAt: now, endAt },
        });
      });
      return { activated: true, subscriptionId: sub.id, requiresPayment: false, decimalPlaces: businessCountry.currency.decimalPlaces };
    }

    // Paid plan: create pending invoice + transaction
    const amountMinor = BigInt(Math.round(Number(plan.price) * (10 ** businessCountry.currency.decimalPlaces)));
    const currencyCode = plan.currencyCode;

    const result = await this.prisma.$transaction(async (tx) => {
      // Cancel any existing PENDING subscriptions for this business
      await tx.businessSubscription.updateMany({
        where: { businessId, status: 'PENDING' },
        data: { status: 'CANCELLED' },
      });

      const subscription = await tx.businessSubscription.create({
        data: { businessId, planId, status: 'PENDING' },
      });

      const invoice = await tx.subscriptionInvoice.create({
        data: {
          subscriptionId: subscription.id,
          amountMinor,
          currencyCode,
          status: 'PENDING',
        },
      });

      return { subscription, invoice, amountMinor };
    });

    // Initialize payment via provider
    const payment = await this.payments.initializePayment({
      userId,
      businessId,
      purpose: 'SUBSCRIPTION',
      referenceId: result.invoice.id,
      amountMinor: result.amountMinor,
      currencyCode,
      description: `Subscription: ${plan.name} (${plan.billingPeriod})`,
    });

    return {
      activated: false,
      requiresPayment: true,
      subscriptionId: result.subscription.id,
      invoiceId: result.invoice.id,
      paymentId: payment.paymentId,
      providerReference: payment.providerReference,
      checkoutUrl: payment.checkoutUrl,
      amountMinor: result.amountMinor.toString(),
      currency: currencyCode,
      decimalPlaces: businessCountry.currency.decimalPlaces,
    };
  }

  async getMySubscription(userId: string, businessId: string) {
    const business = await this.prisma.business.findUnique({ where: { id: businessId } });
    if (!business) throw new NotFoundException('Business not found');
    if (business.ownerId !== userId) throw new ForbiddenException();

    // Lazy expiry: if endAt < now, mark EXPIRED
    await this.prisma.businessSubscription.updateMany({
      where: { businessId, status: 'ACTIVE', endAt: { lt: new Date() } },
      data: { status: 'EXPIRED' },
    });

    const sub = await this.prisma.businessSubscription.findFirst({
      where: { businessId },
      orderBy: { createdAt: 'desc' },
      include: {
        plan: true,
        invoices: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    });

    if (!sub) {
      // No subscription yet → return free tier if available
      const country = await this.prisma.country.findUnique({ where: { id: business.countryId } });
      const freePlan = country
        ? await this.prisma.subscriptionPlan.findFirst({
            where: { currencyCode: country.currencyCode, name: 'Free', isActive: true },
          })
        : null;
      return { current: null, freePlan };
    }

    return {
      current: {
        ...sub,
        plan: { ...sub.plan, price: sub.plan.price.toString() },
        invoices: sub.invoices.map((i) => ({ ...i, amountMinor: i.amountMinor.toString() })),
      },
    };
  }

  async listInvoices(userId: string, businessId: string) {
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
      include: { country: { include: { currency: true } } },
    });
    if (!business) throw new NotFoundException();
    if (business.ownerId !== userId) throw new ForbiddenException();

    const invoices = await this.prisma.subscriptionInvoice.findMany({
      where: { subscription: { businessId } },
      orderBy: { createdAt: 'desc' },
      include: { subscription: { include: { plan: true } } },
    });

    return invoices.map((i) => ({
      id: i.id,
      amountMinor: i.amountMinor.toString(),
      currency: i.currencyCode,
      decimalPlaces: business.country.currency.decimalPlaces,
      status: i.status,
      paidAt: i.paidAt,
      createdAt: i.createdAt,
      planName: i.subscription.plan.name,
    }));
  }
}
