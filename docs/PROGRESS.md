# Progress

## Current status
Milestone 1 prototype has been extended with Resources, Contacts, and updated Show workflows on `feat/interactive-ui-prototype`.

## Completed
- Confirmed `dankku-hub/yew-os` is public, empty, and had no commits or files before this work.
- Recorded the latest brief as the source of truth, including Store, Orders, and Inventory in MVP.
- Documented the modular-monolith architecture and proposed logical database relationships.
- Recorded unresolved payment, shipping, inventory-channel, and permission decisions.
- Added the project README and planning documents.
- Added a Next.js App Router + TypeScript application scaffold with a minimal monochrome responsive UI.
- Added clickable Admin Dashboard, Projects, Tasks (list/board), Shows, Merch, Orders, Inventory, and Settings views.
- Added Store catalog/product detail, cart, gated checkout validation, and demo order lookup.
- Added typed demo entities, sample records, browser `localStorage` persistence, and reset-to-seed behavior.
- Fixed Admin section filters to remain independent, wired related-task filtering to the selected show, and made dashboard/show listings include show time.
- Added show month filtering, editable show times/details, and a 1–10 photo gallery stored locally in IndexedDB (JPG/PNG/WebP, 10 MB per file).
- Applied dark theme tokens and component styles across Admin and Store; improved terminal order-status rendering.
- Split Admin navigation into Workspace, Store, and Resources; added Year Plan, Technical Rider, Stage Plot, and Contact Database views with editable external URLs.
- Grouped Merch, Orders, and Inventory under Store navigation alongside Store preview.
- Added searchable/editable contacts with role tags, phone, and Admin-view bank details; show teams are editable using the contact list.
- Reworked show create/edit forms into information, Show Details, and Notes; added Maps URL fields (URLs display directly until integration), status migration, and removed the Show preparation/Production links blocks.
- Improved Kanban card wrapping for long titles and narrow screens.
- Added editable City, Position, and Bank option lists in Settings; seeded all 77 Thai provinces and Thai bank abbreviation choices. Contact phone/account input is digit-only and 10 digits maximum, with the requested display formats.
- Show lists and detail headers display City; team cards display each person's colored position tags.
- Recorded future Google Calendar event creation and Google Sheets finance automation as follow-up integrations; neither sends data externally in this milestone.
- Added Playwright coverage for task quick-add and board/list controls, show create/edit/month/photo flows, related-task filtering, cart/checkout guard, inventory validation/history, mobile navigation, and dark surfaces.
- Confirmed no Supabase, payment provider, external API, production deployment, or paid service is configured.

## Not started
- Supabase project, migrations, Auth, RLS.
- Production-backed Admin/Store operations and authorization tests.

## Checks
- Repository metadata and empty contents verified through GitHub.
- Root and documentation files verified after creation.
- TypeScript typecheck passed (`tsc --noEmit`).
- ESLint passed (`eslint src tests/e2e`).
- Playwright end-to-end suite passed: 15 tests, including Resources, Contacts, show team editing, Maps URLs, legacy status migration, configurable options, phone/account formatting, task board, Store, inventory, and responsive navigation.
- Next.js production build passed with the Webpack/WASM fallback.
- This environment cannot load signed native Next.js SWC binaries; Next.js uses its WASM fallback. Tailwind's native Lightning CSS PostCSS pipeline also could not load, so the prototype uses its own small global CSS token/system while keeping Tailwind/shadcn foundations available for the next build environment.

## Next
Review the prototype flows and layout. Begin Milestone 2 (Supabase migrations, Auth, and RLS) only after the owner approves connecting an actual Supabase project; payment and shipping decisions remain open.
