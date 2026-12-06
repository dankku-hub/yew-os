# Architecture

## Direction
Use a modular monolith: one Next.js application with distinct public and authenticated route groups, shared server-side domain services, and Supabase PostgreSQL. This fits a 4–6 person team and keeps deployment and operational work small while preserving domain boundaries.

## Logical components
- **Presentation**: Next.js App Router; public Store and private Admin routes; responsive shared UI primitives.
- **Domain modules**: projects, tasks, shows, catalog, orders, inventory, identity/access.
- **Server boundary**: server actions/route handlers call validated domain services; every mutation checks the authenticated actor and authorization.
- **Data**: Supabase PostgreSQL with migrations, constraints, indexes, and RLS.
- **Auth**: Supabase Auth with cookie-backed SSR sessions.
- **Files**: Supabase Storage for lightweight product imagery; Dropbox links for large original documents and production files.
- **Operations**: GitHub for source and review; Vercel as planned host; Playwright for end-to-end coverage.

## Proposed source layout
```
src/
  app/
    (public)/store/
    (public)/cart/
    (public)/checkout/
    (public)/order/[orderNumber]/
    (admin)/admin/
  components/
    ui/
    layout/
  features/
    auth/ projects/ tasks/ shows/ catalog/ orders/ inventory/
  lib/
    supabase/ validation/ permissions/
  server/
    projects/ tasks/ shows/ catalog/ orders/ inventory/
supabase/
  migrations/
  seed.sql
docs/
```
Keep UI modules close to their domain when feature growth makes that clearer; avoid premature package/workspace splitting.

## Security boundaries
- Public queries expose only published product data and safe order lookup data.
- Admin routes require a valid server-verified session.
- Mutations validate input on the server and check authorization independently of UI state.
- RLS applies to private tables; service role credentials never reach browser bundles.
- Finance-sensitive show/payment fields need explicit role policies.
- Checkout, reservations, deductions, cancellations, and refunds use database transactions and idempotency protections.

## Checkout and inventory
Model checkout as an auditable workflow. A single server-side transactional operation should validate purchasable variants and quantities, reserve stock according to the confirmed reservation policy, create an order and immutable item snapshots, and record the idempotency key. Payment verification and fulfillment transitions should append history. Avoid client-side stock writes.

## Environments
Separate local/development and production Supabase projects and environment variables. Do not configure or deploy production until the owner approves. Add backup and recovery procedures before production use.
