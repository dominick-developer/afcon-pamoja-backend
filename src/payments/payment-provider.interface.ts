/**
 * PaymentProvider interface — Section 33
 * Every country-specific provider implements this.
 * Amount is BigInt minor units (never float).
 */
export interface InitializePaymentInput {
  amountMinor: bigint;
  currency: string;
  reference: string;         // our internal reference (e.g., invoice id)
  customerReference: string; // user id or phone
  description: string;
  idempotencyKey: string;
}

export interface InitializePaymentResult {
  providerReference: string;
  checkoutUrl?: string;
  status: 'pending' | 'requires_action' | 'failed';
}

export interface VerifyPaymentResult {
  status: 'success' | 'pending' | 'failed';
  amountMinor?: bigint;
  currency?: string;
  paidAt?: Date;
  failureReason?: string;
}

export interface PaymentProvider {
  readonly name: string;
  initializePayment(input: InitializePaymentInput): Promise<InitializePaymentResult>;
  verifyPayment(providerReference: string): Promise<VerifyPaymentResult>;
  verifyWebhookSignature(rawBody: string, signature: string): boolean;
}
