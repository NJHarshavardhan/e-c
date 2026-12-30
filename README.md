# Multi-Tenant E-Commerce Platform

Next.js 16 (App Router) + Supabase Postgres + custom auth (bcrypt, email OTP, JWT sessions).

## Setup

```bash
cp .env.example .env.local
# Fill Supabase keys, JWT_SECRET (>=32 chars), Resend, ADMIN_* vars

npm install
npm run db:migrate
npm run db:seed
npm run dev
```

Admin: username `admin` (or ADMIN_EMAIL) with ADMIN_INITIAL_PASSWORD. Forced password change on first login.

## Architecture

- `app/api/*` → `services/*` → `repositories/queries/*` → Supabase service role
- Response: `{ success, data, message }` or `{ success, error: { code, message, details } }`
- Env validated with Zod; OTP_DEV_MODE refused in production
- Tenant isolation: `organization_id` on every tenant table; server derives org from session/host
- RBAC: `requirePermission(ctx, module, action)`

## Portals

| Portal | Route | Scope |
|--------|-------|--------|
| Admin | `/admin` | Platform |
| Organization | `/org` | Own store |
| Storefront | `/store/[slug]` | That store |

## Migrations (`supabase/migrations/`)

1. `001_init_auth` — users, otps, sessions  
2. `002_auth_security` — username, status, OTP attempts, rate_limits  
3. `003_identity_rbac` — permissions, roles, memberships  
4. `004_platform` — orgs, plans, payments  
5. `005_catalog` — product types, attributes, products, variants  
6. `006_commerce` — carts, orders, coupons  
7. `007_site_ops` — themes, pages, email outbox, audit logs  
8. `008_order_fn` — atomic `place_order`

## Security

- HttpOnly Secure SameSite=Lax cookies  
- Reset OTP only allows password set, then revokes sessions  
- No password overwrite on unverified re-signup  
- DB-backed rate limits and OTP attempt caps  
- Secrets never returned to the browser  

## New in this layer

- `GET/POST /api/v1/admin/organizations` — list/create
- `PATCH /api/v1/admin/organizations/:id` — update, `action: approve|suspend`
- `GET/POST /api/v1/org/product-types` — tenant-scoped
- `POST /api/v1/org/product-types/:id/attributes`
- `GET/POST /api/v1/org/products` — create with optional default variant
- UI: `/admin/organizations`, `/org/product-types`, `/org/products`, `/change-password`
- `proxy.ts` redirects unauthenticated users away from `/admin` and `/org`

## Scripts

- `npm run db:migrate` — apply migrations  
- `npm run db:seed` — seed admin  
- `npm run typecheck` — TypeScript check  
- `npm run lint` — ESLint  

See `PROGRESS.md` for remaining work (payments UI, full product forms, e2e tests).
