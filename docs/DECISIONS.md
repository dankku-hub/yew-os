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
- **Prototype UI**: English, responsive, minimal dark grayscale system-font interface; Admin navigation is sidebar on desktop and bottom navigation on mobile.
- **Demo persistence**: Admin/Store records and cart use browser `localStorage`; show photos use IndexedDB to store file blobs locally, limited to 10 JPG/PNG/WebP files of at most 10 MB each per show.
- **Demo reset**: Admin Settings restores seeded records and clears demo cart state and locally stored show photos.
- **Resource links**: Year Plan, Technical Rider, Stage Plot, and other reference materials are saved as labels and URLs; links may use Dropbox, Google Drive, or another provider.
- **Show map fields**: Save the provided map URL and display the URL itself until a Maps integration can resolve a place name.
- **Show statuses**: `To Be Confirmed`, `Confirmed`, `Completed`, and `Cancelled`; old `Pending` records migrate to `To Be Confirmed`.
- **Show team and contacts**: Show assignments come from the editable Contact Database. Bank details are visible only in Admin views; real authorization must be enforced by authenticated server roles after backend integration.
- **Contact and Show options**: City, position, and bank option lists are editable in Settings. Cities start with all 77 Thai provinces; banks start with Thai abbreviation defaults. Contact phone numbers are 10 digits and display as `000-000-0000`; account numbers are 10 digits and display as `000-0-00000-0`.
- **Future integrations**: Google Calendar event creation on show save and Google Sheets finance automation are planned follow-up work. No external account connection or data transfer is part of this prototype milestone.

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
