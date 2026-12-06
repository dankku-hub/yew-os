# YEW OS Project Brief

## Purpose
Build a production-ready, responsive web application for YEW, an independent music band based in Thailand. It serves a small internal team (initially 4–6 users) and public merchandise customers.

## Product environments
- **YEW Admin**: authenticated private workspace for the team.
- **YEW Store**: public merchandise storefront.
- Both live in one modular monolith and use shared backend services and a shared PostgreSQL database, with strict access boundaries.

## Confirmed MVP modules
1. Dashboard: tasks due today and overdue, upcoming deadlines and shows, active projects, new orders, and basic sales summary.
2. Projects and tasks: project status/dates/members; task descriptions, status, priority, due dates, multiple assignees, checklist, comments, links/attachments, activity history; list and Kanban views.
3. Shows and events: schedule, venue, organizer/contact, status, fees and expenses, team, Dropbox/document links, related project and tasks.
4. Merch and catalog: products, images, categories, SKU, cost and sale price, variants, sizes/colors, publication state.
5. Store and orders: browse, product details, variants, cart, checkout, order confirmation/status; internal order review, payment verification, fulfillment, tracking, history.
6. Inventory: variant-level stock, auditable movements, reservations, safe adjustments, oversell prevention, future compatibility with booth inventory.

## Proposed statuses
- Tasks: To Do, In Progress, Review, Done.
- Orders: Pending Payment, Payment Submitted, Payment Verified, Processing, Shipped, Completed, Cancelled, Refunded.

## Initial roles
- Admin: full internal access.
- Member: access to permitted internal work.
- Finance: financial information and relevant reports.
The final permission matrix remains to be specified before policies are implemented.

## Technology direction
Next.js, TypeScript, Tailwind CSS, shadcn/ui, Supabase PostgreSQL/Auth/Storage, Vercel, GitHub, and Playwright. Prefer a modular monolith. Versions and concrete configuration are selected in the implementation scaffold after compatibility checks.

## Operational expectations
Responsive desktop/tablet/mobile. English UI. Asia/Bangkok timezone. Currency defaults to THB for band operations; store currency/shipping details need confirmation. Dropbox remains the home for large originals; the app stores links and lightweight assets.

## Explicitly unresolved
- Store domain: same website, subdomain, or separate website.
- Payment: bank transfer with slip, report-later transfer, or gateway.
- Shipping: Thailand only or international.
- Online and booth stock: shared or separate.
- Preorders, limited editions, multilingual UI, scheduled product release, discount codes, shipping rates, customer notifications.
- Detailed role and field-level finance permissions.
- Stock reservation timing and expiry/cancellation behavior.
These choices must be recorded before dependent workflows are finalized.

## Out of scope until separately approved
Native mobile app, full accounting, booth sales/stock transfer, advanced analytics, AI workflows, and payment gateway integration unless selected as the MVP payment option.
