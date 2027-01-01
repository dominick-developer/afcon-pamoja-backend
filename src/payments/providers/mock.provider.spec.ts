import { MockPaymentProvider } from './mock.provider';

describe('MockPaymentProvider webhook signatures', () => {
  const provider = new MockPaymentProvider();

  it('accepts a signature for the exact raw request body', () => {
    const body = '{"eventId":"evt-1","eventType":"payment.success"}';
    const signature = provider.signPayload(body);

    expect(provider.verifyWebhookSignature(body, signature)).toBe(true);
  });

  it('rejects a signature when the raw request body has changed', () => {
    const body = '{"eventId":"evt-1","eventType":"payment.success"}';
    const signature = provider.signPayload(body);

    expect(
      provider.verifyWebhookSignature(
        '{"eventId":"evt-2","eventType":"payment.success"}',
        signature,
      ),
    ).toBe(false);
  });

  it('rejects malformed signatures without throwing', () => {
    expect(provider.verifyWebhookSignature('body', 'not-a-valid-signature')).toBe(
      false,
    );
  });
});
