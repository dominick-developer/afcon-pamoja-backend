import { ForbiddenException, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { MockPaymentProvider } from './providers/mock.provider';
import { PaymentsService } from './payments.service';

describe('PaymentsService mock-payment safeguards', () => {
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
    jest.restoreAllMocks();
  });

  it('does not initialize mock payments in production', async () => {
    process.env.NODE_ENV = 'production';
    const provider = {
      initializePayment: jest.fn(),
    } as unknown as MockPaymentProvider;
    const service = new PaymentsService({} as PrismaService, provider);

    await expect(
      service.initializePayment({
        purpose: 'OTHER',
        referenceId: 'ref-1',
        amountMinor: BigInt(1000),
        currencyCode: 'TZS',
        description: 'Test payment',
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);

    expect(provider.initializePayment).not.toHaveBeenCalled();
  });

  it('skips downstream work when another webhook already claimed the payment', async () => {
    const paymentTransaction = {
      findUnique: jest.fn().mockResolvedValue({
        id: 'payment-1',
        purpose: 'OTHER',
        status: 'PENDING',
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    };
    const subscriptionInvoice = {
      findUnique: jest.fn(),
    };
    const tx = { paymentTransaction, subscriptionInvoice };
    const prisma = {
      $transaction: jest.fn((callback: (client: typeof tx) => Promise<void>) =>
        callback(tx),
      ),
    } as unknown as PrismaService;
    const service = new PaymentsService(prisma, {} as MockPaymentProvider);

    await service.processSuccessfulPayment('payment-1', new Date());

    expect(paymentTransaction.updateMany).toHaveBeenCalledWith({
      where: { id: 'payment-1', status: { not: 'PAID' } },
      data: expect.objectContaining({ status: 'PAID' }),
    });
    expect(subscriptionInvoice.findUnique).not.toHaveBeenCalled();
  });

  it('prevents one user from completing another user payment', async () => {
    const transaction = {
      id: 'payment-1',
      userId: 'owner-1',
      status: 'PENDING',
      providerReference: 'MOCK-1',
    };
    const prisma = {
      paymentTransaction: {
        findUnique: jest.fn().mockResolvedValue(transaction),
      },
    } as unknown as PrismaService;
    const provider = {
      verifyPayment: jest.fn(),
    } as unknown as MockPaymentProvider;
    const service = new PaymentsService(prisma, provider);

    await expect(
      service.simulateMockPaymentSuccess('payment-1', 'other-user'),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(provider.verifyPayment).not.toHaveBeenCalled();
  });
});
