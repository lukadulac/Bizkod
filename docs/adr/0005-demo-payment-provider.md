# 0005 — Demo payment provider behind a Stripe-shaped interface

**Status:** accepted (2026-12-05)

## Context
Tourists pay for Bookings and Guides pay a monthly Subscription per Service. A real payment provider (account, KYC, live keys) is not possible in a 12-hour hackathon, but the jury should see a payment flow that would work with a real one: saved cards, automatic charges, failures and retries, refunds, no double charges.

## Decision
- All money movement goes through a **`PaymentProvider` interface** (same pattern as `Mailer`): `createPaymentMethod`, `charge`, `refund`. The services never call a provider directly.
- **`DemoPaymentProvider`** is the only implementation now. It keeps no real money and decides the result from the card:

  | Test card | Result |
  |---|---|
  | `4242 4242 4242 4242` | Always succeeds |
  | `4000 0000 0000 9995` | Fails with `insufficient_funds` |
  | `4000 0000 0000 0002` | Fails with `card_declined` |

  These are Stripe's published test numbers, so a later switch to Stripe test mode keeps the same demo script.
- **Cards are tokenized.** `POST /api/payments/methods` hands the card to the provider and stores only the token (`pm_demo_…`), brand, last 4 digits and expiry in `payment_methods`. The full number and CVC are never written to the database or to logs. In production the card goes from the app straight to Stripe Elements and never reaches our server.
- **One row per charge attempt** in `payments`, with the provider's decline code on failure. A failed attempt is never overwritten; a retry is a new row.
- **Idempotency:** every charge and refund sends an `idempotency_key` (unique in the database). A repeated request returns the first result instead of charging again. Partial unique indexes also stop a second successful payment for the same booking or subscription period.
- **Provider events** (webhooks in a real provider) are logged in `payment_events`, unique by `provider_event_id`, so an event delivered twice is processed once. The demo provider emits them synchronously.
- **Commission** is copied onto each booking (`commission_bps`, `platform_fee_amount`) when it is created, so a later change of the rate does not change past bookings.
- **No payouts.** Guide earnings are calculated from bookings and refunds. A real version would use Stripe Connect transfers.
- Money is an integer number of cents plus a currency code; the platform uses EUR only for now.

## Why
- The interface keeps the business logic identical for demo and production; switching is a new adapter plus config.
- Tokenization, idempotency and an event log are what real payment systems require; showing them answers "how does this handle money responsibly".
- Keeping card numbers out of our system keeps us out of most of PCI DSS scope.

## Consequences
- Charges are synchronous in the demo. A real provider may need 3-D Secure (an extra customer step) and asynchronous webhooks; the booking statuses already allow a payment to stay `pending`.
- Renewals and retries need a scheduled job (spec 0002, "Jobs").
- Rejected: storing card numbers (security and PCI scope), integrating Stripe now (accounts and keys take time and the jury cannot run it offline).
