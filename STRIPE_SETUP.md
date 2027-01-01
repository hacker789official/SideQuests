# Nightfall Stripe setup

Checkout is deliberately unavailable until all server-side settings below are present. The app accepts only the fixed `monthly` and `yearly` plan keys; it never accepts an amount or Stripe Price ID from the browser.

## Vercel environment variables

Set these for the intended Vercel environment (start with **Preview** and Stripe test mode):

- `STRIPE_SECRET_KEY` — Stripe secret key (`sk_test_…` for testing; `sk_live_…` only after launch approval).
- `STRIPE_CHECKOUT_ENABLED` — must be exactly `true` before the UI or API will start checkout; leave unset/false until pricing, member terms, and test flows are approved.
- `STRIPE_WEBHOOK_SECRET` — endpoint signing secret (`whsec_…`) for `/api/stripe/webhook`.
- `STRIPE_PRICE_MONTHLY` — recurring Stripe Price ID for the monthly plan (`price_…`).
- `STRIPE_PRICE_YEARLY` — recurring Stripe Price ID for the annual plan (`price_…`). Either plan may be left unset.
- `SIDEQUESTS_APP_URL` — canonical site origin, for example `https://your-production-domain.example` (no path or trailing route).
- `KV_REST_API_URL` and `KV_REST_API_TOKEN` — durable Upstash Redis REST URL and token. The existing `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` aliases are also supported.

Never use `NEXT_PUBLIC_` for Stripe secrets or database tokens. Configure the webhook signing secret and API key only as encrypted Vercel server environment variables.

## Stripe setup

1. Create recurring Products/Prices in Stripe test mode and set their Price IDs in Vercel. The amount, currency, and renewal interval shown to customers come from Stripe's configured Price.
2. Create a webhook endpoint at `https://<canonical-host>/api/stripe/webhook` with these event types: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, and `customer.subscription.deleted`.
3. Copy that endpoint's signing secret into `STRIPE_WEBHOOK_SECRET`, deploy, and verify an end-to-end test subscription in Stripe test mode before considering live mode.
4. After test verification and launch approval, set `STRIPE_CHECKOUT_ENABLED=true` for the intended Vercel environment. The app grants membership only after a webhook with a valid Stripe signature is received and its entitlement is stored in Upstash. A successful browser return URL alone does not grant membership.

The current UI does not promise playback rights or exclusive film access. A production launch should also publish clear terms, renewal/cancellation/refund policy, privacy disclosures, and applicable tax/business details.
