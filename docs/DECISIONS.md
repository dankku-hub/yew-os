# Decisions

Record important product and technical choices here. “Proposed” is not final until accepted by the product owner.

## Accepted direction
- **Product scope**: latest project brief in this conversation controls; Admin and Store are both part of the MVP.
- **Architecture**: modular monolith.
- **Repository**: `dankku-hub/yew-os` is the source repository.
- **Team size**: start with 4–6 internal users.
- **Storage**: Dropbox remains primary for large originals; app may store Dropbox links and lightweight assets.
- **Safety**: no production deployment or paid service activation without explicit owner approval.
- **Prototype boundary**: Milestone 1 uses sample data persisted in browser `localStorage`; checkout validates fields but does not create an order or collect payment.
- **Prototype UI**: English, responsive, grayscale, minimal system-font interface; Admin navigation is sidebar on desktop and bottom navigation on mobile.
- **Demo reset**: Admin Settings restores seeded records and clears demo cart state.

## Technical recommendations (pending implementation)
- Next.js App Router + TypeScript.
- Supabase PostgreSQL/Auth/Storage with migrations and RLS.
- Server-side validation and authorization for all mutations.
- Transactional inventory and checkout; immutable order-item snapshots.
- English UI, Asia/Bangkok operations timezone, THB for band expenses.
- The prototype currently styles its minimal UI with a small global CSS token layer. Tailwind and shadcn foundations are installed for subsequent UI work; applying the Tailwind v4 PostCSS pipeline is deferred because this macOS environment rejects its native Lightning CSS binary.

## Open product decisions
1. Store domain and public route arrangement.
2. Initial payment workflow (transfer/slip, report-later transfer, or gateway).
3. Shipping territory and rate calculation.
4. Online versus booth stock model.
5. Preorders, limited releases, launch scheduling, discount codes, localization, customer notifications.
6. Finance visibility and exact Admin/Member/Finance permissions.
7. Stock reservation timing, expiry, cancellation/refund behavior.
8. Customer data retention and safe order-status lookup.
9. Store currency/tax requirements.

Do not silently choose answers to open product decisions. When a choice blocks a milestone, ask one focused question; otherwise defer and document.
