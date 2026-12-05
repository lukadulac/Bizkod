import { randomUUID } from 'node:crypto';

/**
 * Port for moving money (ADR 0005). Business code (the payments module) calls only this interface;
 * a Stripe adapter would be a new implementation, not a change to the services.
 *
 * Results never throw for a declined card: they return `ok: false` with a provider decline code.
 * Implementations must never log card numbers, CVCs or full tokens.
 */
export interface PaymentProvider {
  readonly name: string;
  createPaymentMethod(card: CardInput): Promise<CreatePaymentMethodResult>;
  charge(input: ChargeInput): Promise<ChargeResult>;
  refund(input: RefundInput): Promise<RefundResult>;
}

/** Raw card details, as typed in the app. Only passed to the provider, never stored or logged. */
export interface CardInput {
  number: string;
  expMonth: number;
  expYear: number;
  cvc: string;
}

/** What we may store in `payment_methods`. */
export interface TokenizedCard {
  token: string;
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
}

export type CreatePaymentMethodResult =
  | { ok: true; card: TokenizedCard }
  | { ok: false; failureCode: 'invalid_number' | 'invalid_expiry' | 'invalid_cvc'; failureMessage: string };

export interface ChargeInput {
  token: string;
  /** Minor units (cents). */
  amount: number;
  currency: string;
  /** The same key always returns the first result, so a retried request never charges twice. */
  idempotencyKey: string;
}

/** An event the provider would deliver by webhook; the payments module logs it in `payment_events`. */
export interface ProviderEvent {
  id: string;
  type: 'charge.succeeded' | 'charge.failed' | 'refund.succeeded' | 'refund.failed';
  payload: Record<string, unknown>;
}

export type ChargeResult =
  | { ok: true; providerPaymentId: string; events: ProviderEvent[] }
  | { ok: false; providerPaymentId: string; failureCode: string; failureMessage: string; events: ProviderEvent[] };

export interface RefundInput {
  providerPaymentId: string;
  amount: number;
  idempotencyKey: string;
}

export type RefundResult =
  | { ok: true; providerRefundId: string; events: ProviderEvent[] }
  | { ok: false; providerRefundId: string; failureCode: string; failureMessage: string; events: ProviderEvent[] };

/** Stripe's published test cards (ADR 0005). Any other valid card number succeeds. */
export const TEST_CARDS = {
  success: '4242424242424242',
  insufficient_funds: '4000000000009995',
  declined: '4000000000000002',
} as const;

const DECLINES: Record<string, { code: string; message: string }> = {
  [TEST_CARDS.insufficient_funds]: { code: 'insufficient_funds', message: 'Your card has insufficient funds.' },
  [TEST_CARDS.declined]: { code: 'card_declined', message: 'Your card was declined.' },
};

/**
 * Demo provider: no real money. The outcome of every charge is decided by the card and encoded in
 * the token (`pm_demo_<outcome>_<random>`), so the provider is stateless across restarts and any
 * instance (server, tests, seed) agrees on a token. Tokens without a known outcome succeed.
 */
export class DemoPaymentProvider implements PaymentProvider {
  readonly name = 'demo';
  private readonly results = new Map<string, ChargeResult | RefundResult>();

  constructor(private readonly now: () => Date = () => new Date()) {}

  async createPaymentMethod(card: CardInput): Promise<CreatePaymentMethodResult> {
    const number = card.number.replace(/[\s-]/g, '');
    if (!/^\d{12,19}$/.test(number) || !passesLuhn(number)) {
      return { ok: false, failureCode: 'invalid_number', failureMessage: 'The card number is not valid.' };
    }
    if (!isValidExpiry(card.expMonth, card.expYear, this.now())) {
      return { ok: false, failureCode: 'invalid_expiry', failureMessage: 'The card has expired or the date is invalid.' };
    }
    if (!/^\d{3,4}$/.test(card.cvc)) {
      return { ok: false, failureCode: 'invalid_cvc', failureMessage: 'The security code is not valid.' };
    }
    const outcome = DECLINES[number]?.code ?? 'success';
    return {
      ok: true,
      card: {
        token: `pm_demo_${outcome}_${randomUUID().replaceAll('-', '')}`,
        brand: brandOf(number),
        last4: number.slice(-4),
        expMonth: card.expMonth,
        expYear: card.expYear,
      },
    };
  }

  async charge({ token, amount, currency, idempotencyKey }: ChargeInput): Promise<ChargeResult> {
    const previous = this.results.get(`charge:${idempotencyKey}`);
    if (previous) return previous as ChargeResult;

    const providerPaymentId = `pay_demo_${randomUUID().replaceAll('-', '')}`;
    const decline = Object.values(DECLINES).find((d) => token.startsWith(`pm_demo_${d.code}_`));
    const payload = { providerPaymentId, amount, currency };
    const result: ChargeResult = decline
      ? {
          ok: false,
          providerPaymentId,
          failureCode: decline.code,
          failureMessage: decline.message,
          events: [event('charge.failed', { ...payload, failureCode: decline.code })],
        }
      : { ok: true, providerPaymentId, events: [event('charge.succeeded', payload)] };

    this.results.set(`charge:${idempotencyKey}`, result);
    return result;
  }

  async refund({ providerPaymentId, amount, idempotencyKey }: RefundInput): Promise<RefundResult> {
    const previous = this.results.get(`refund:${idempotencyKey}`);
    if (previous) return previous as RefundResult;

    const providerRefundId = `re_demo_${randomUUID().replaceAll('-', '')}`;
    const result: RefundResult = providerPaymentId.startsWith('pay_demo_')
      ? { ok: true, providerRefundId, events: [event('refund.succeeded', { providerRefundId, providerPaymentId, amount })] }
      : {
          ok: false,
          providerRefundId,
          failureCode: 'payment_not_found',
          failureMessage: 'No such payment.',
          events: [event('refund.failed', { providerRefundId, providerPaymentId, amount })],
        };

    this.results.set(`refund:${idempotencyKey}`, result);
    return result;
  }
}

export function createPaymentProvider(name: 'demo', now: () => Date): PaymentProvider {
  switch (name) {
    case 'demo':
      return new DemoPaymentProvider(now);
  }
}

function event(type: ProviderEvent['type'], payload: Record<string, unknown>): ProviderEvent {
  return { id: `evt_demo_${randomUUID().replaceAll('-', '')}`, type, payload };
}

function passesLuhn(number: string): boolean {
  let sum = 0;
  for (let i = 0; i < number.length; i++) {
    let digit = Number(number[number.length - 1 - i]);
    if (i % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}

function isValidExpiry(month: number, year: number, now: Date): boolean {
  if (!Number.isInteger(month) || !Number.isInteger(year) || month < 1 || month > 12) return false;
  // A card is valid until the end of its expiry month.
  const endOfMonth = Date.UTC(year, month, 1);
  return endOfMonth > now.getTime();
}

function brandOf(number: string): string {
  if (number.startsWith('4')) return 'visa';
  if (/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(number)) return 'mastercard';
  if (/^3[47]/.test(number)) return 'amex';
  return 'unknown';
}
