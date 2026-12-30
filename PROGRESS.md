# Progress — Multi-Tenant E-Commerce Platform

## Done
- Migrations 001–008
- Security-hardened auth + cookies + rate limits
- Admin orgs CRUD (approve/suspend) + UI
- Org product types / products + tenant isolation
- **Plans API + UI** (`/api/v1/admin/plans`, `/admin/plans`)
- **PaymentProvider interface**: Stripe, Razorpay (UPI-ready), Manual
- Plan payment start + mark manual paid + activate subscription/org
- Webhooks: `/api/v1/webhooks/stripe`, `/api/v1/webhooks/razorpay` (deduped events, amount check)
- **Impersonation**: start/end API, short-lived session with impersonator_id, audit log, Exit banner component
- **Storefront**: public products list/detail, cart add/get, checkout → `place_order` RPC
- Audit helper `writeAuditLog`
- Cross-tenant isolation test script `tests/tenant-isolation.test.mjs`
- proxy middleware, change-password, cookie useAuth

## Remaining
- Wire Stripe Payment Element / Razorpay Checkout on UI
- Full impersonation user picker in admin UI
- Email outbox worker + Resend webhooks
- Org payment keys (encrypted) for store checkout
- OpenAPI from Zod
- E2E Playwright suite

## Run
```bash
cp .env.example .env.local
npm install && npm run db:migrate && npm run db:seed && npm run dev
# optional: node tests/tenant-isolation.test.mjs
```
