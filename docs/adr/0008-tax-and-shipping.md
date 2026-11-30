# 8. Tax and shipping

Date: 2026-11-28

## Status

Accepted. Owner decisions 6 and 7 in `docs/evidence/PR0/DECISIONS.md:12-13`.

**Note, 2026-11-29:** tax and shipping move to the commerce backend. Medusa owns shipping options, rates and Stripe Tax, so decisions 1, 2 and 4 are superseded by [ADR 0015](0015-commerce-and-stripe-boundary.md): no Payload shipping-methods collection and no Payload tax hook will be built. Decision 3 (integer minor units, computed on the server) and the contiguous-US scope still hold, now enforced in Medusa.

## Context

ATELIER sells physical furniture in the US only, in USD (decision 6). Law 9: prices are integer minor units with a currency code, and totals, tax, discounts and stock are computed on the server; the client never sends a price.

What the audit found in the Payload ecommerce template at `9402c41`:

- `ecommercePlugin` options in the template are `access`, `customers`, `orders`, `payments`, `products`; the plugin also accepts `addresses`, `carts`, `currencies`, `inventory`, `transactions` and `slugMap` (AUDIT.md:985-997, :1014). None is a tax or shipping option, and the template configures neither (DECISIONS.md:13, Phase 0 column).
- Currencies default to USD only (`sanitizePluginConfig.ts:43-46`, AUDIT.md:1002).
- Payments go through `stripeAdapter` from `@payloadcms/plugin-ecommerce/payments/stripe` with a secret key, publishable key and webhook secret (AUDIT.md:994, :1047). The webhook must be mounted where Payload REST is served ([ADR 0005](0005-admin-topology.md); AUDIT.md:1099, :1180).
- The server SDK to add is `stripe` 23.2.0, API version `2026-11-18.endive` (AUDIT.md:1376, :1417).

What Stripe documents (read 2026-11-28):

- The Tax Calculations API, `POST /v1/tax/calculations`, takes `currency`, `line_items` (amount, reference, `tax_code`), `customer_details.address` with `address_source=shipping`, and `shipping_cost`, and returns a calculation with `amount_total` and `tax_amount_exclusive` (https://docs.stripe.com/api/tax/calculations/create, https://docs.stripe.com/tax/custom).
- Stripe only calculates tax where the account has an active tax registration; elsewhere the calculation returns zero tax (https://docs.stripe.com/tax/custom).
- In a PaymentIntents integration, the calculation is attached to the PaymentIntent, and in the "simplified" integration Stripe records the tax transaction on payment success and the reversal on refund (https://docs.stripe.com/tax/payment-intent).

## Decision

1. **Tax:** the server calls the Stripe Tax Calculations API with the bag's line items, the shipping cost and the shipping address, before payment. The total shown at checkout and charged includes that tax. The calculation is attached to the PaymentIntent with the simplified integration, so Stripe records the tax transaction and refund reversals.
2. **Shipping:** contiguous US only. Parcel rates by delivery class, plus a white-glove fee per order with a delivery-slot picker. Rates live in a Payload **Shipping methods** collection, so the merchant edits them in the admin. The server picks the rate from the collection; the client sends only the chosen method's id.
3. **Money:** every amount, including tax and shipping, is an integer in cents with `currency: 'usd'`, computed on the server (law 9).
4. Tax and shipping run in a Payload hook or endpoint around the ecommerce plugin's cart and order flow, since the plugin has no option for them. W6 names the exact hook against the installed plugin before writing it (law 1).

## Alternatives considered

- **A fixed tax table.** US sales tax varies by state and locality, so one table is wrong for most addresses. Rejected by decision 7.
- **Stripe Checkout with automatic tax.** Handles tax and the payment page together, but the bag and checkout are native screens on iOS and Android, and Checkout is a hosted web page. Rejected.
- **A carrier rate API for shipping.** Furniture here ships by delivery class with a flat white-glove fee, so a live carrier rate API would add a vendor and an outage path for rates the merchant already sets by hand. Rejected for v1; a v1.1 option.

## Consequences

- The merchant adds a Stripe tax registration for each state where it must collect tax; without one, Stripe returns zero tax for that state. Setup notes for this go in W6's runbook.
- Each checkout makes one Stripe Tax call before payment, and a new one whenever the address, bag or shipping method changes.
- Alaska, Hawaii and US territories are excluded in v1 (contiguous US). The address form says so before the customer reaches payment.
- The Stripe Tax calls and the shipping rules are NOT VERIFIED until W6 runs them in Stripe test mode.
