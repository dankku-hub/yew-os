# Database Schema (proposed)

This is a logical proposal, not a migration. Columns, enums, delete behavior, privacy policy, and status transitions must be refined before SQL is applied.

## Identity and access
- `profiles`: one row per `auth.users` identity; display name, role, timestamps.
- `project_members`: project/user membership, unique per pair.
- Role values initially Admin, Member, Finance; exact capability matrix is still open.

## Projects, tasks, shows
- `projects`: name, description, status, start/due dates, creator, timestamps.
- `tasks`: optional `project_id`, optional `show_id`, title, description, status, priority, due date, creator, timestamps. A task may be linked to both.
- `task_assignees`: many-to-many task/profile relation, unique pair.
- `task_checklist_items`: ordered items, completion state and audit timestamps.
- `task_comments`: author, body, timestamps.
- `shows`: show details, start time with timezone-aware semantics, venue/location, organizer/contact, status, optional project.
- `show_members`: many-to-many show/profile relation.
- `contacts` (planned): team and external contacts with phone, editable role tags, and bank-account fields. Bank details require Admin-only server authorization and privacy handling before production use.
- `show_team` (planned): join records linking shows to contacts instead of free-text team names.
- `resources` (planned): named external references grouped by Year Plan, Technical Rider, Stage Plot, or another resource type.
- `show_expenses`: category, amount in minor currency units, currency, note, finance visibility.
- `show_documents`: label, URL/storage key, document type and metadata.
- `activity_logs`: actor, entity type/id, action, safe structured change summary, timestamp.

The current interactive prototype keeps contacts, resources, and show records in browser `localStorage`; this is not a production database schema or an access-control boundary.

## Catalog, orders, inventory
- `products`: name, slug, description, category, publication state, image references, timestamps.
- `product_variants`: product, SKU (unique), size/color/option attributes, price and cost in minor units, currency, active state.
- `customers`: minimum contact/shipping details needed to fulfill orders; retention policy to be decided.
- `orders`: unique public order number, customer relation/snapshot as appropriate, status, totals/currency, idempotency key, timestamps.
- `order_items`: order, variant reference where retained, quantity, and immutable product name/SKU/variant/price snapshots.
- `payments`: order, method, amount/currency, status, submitted proof reference if enabled, verification actor/time and provider reference.
- `shipments`: order, address snapshot, carrier, tracking number, status and timestamps.
- `inventory_movements`: variant, movement type, quantity delta, source/reference, actor, note, timestamp; append-only.
- `stock_reservations`: variant, order, quantity, state, expiry/release/deduction timestamps; unique lifecycle constraints.

## Key constraints and indexes
- Non-negative quantities/prices where applicable; positive order-item quantities.
- Unique SKU, product slug, order number, and checkout idempotency key.
- Foreign keys with deliberate delete restrictions for financial/order history.
- Index task due/status, membership lookups, upcoming show time, product publication, order status/created time, variant stock ledger, reservation expiry.
- Preserve purchased item snapshots so catalog edits cannot change historical orders.
- Inventory balances must reconcile to movements and active reservations; use transactions/locking for competing checkouts.
- Use integer minor currency units plus ISO currency code to avoid floating point monetary arithmetic.
- RLS enabled for private tables; public catalog access limited to published records.

## Open schema decisions
Customer privacy/retention, order lookup token design, exact payment evidence model, reservation timing/expiry, booth channel model, timezone representation, and detailed role policies must be settled before migrations for those flows.
