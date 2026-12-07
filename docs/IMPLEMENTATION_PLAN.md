# Implementation Plan

Work in reviewable milestones. Each milestone should update this document and `PROGRESS.md`, implement its own checks, and leave production deployment and paid services untouched without approval.

## Milestone 0 — Repository foundation
- Confirm repository baseline and source-of-truth requirements.
- Record architecture, schema proposal, unresolved decisions, and roadmap.
- Establish README and progress tracking.
- **Exit**: documented scope and boundaries reviewed.

## Milestone 1 — Application scaffold and interactive prototype (complete)
- Create Next.js App Router + TypeScript project and lock compatible dependencies.
- Establish Tailwind/shadcn project foundation and the minimal prototype's CSS token system.
- Add working Admin and Store demo flows backed by typed sample data and browser `localStorage`.
- **Exit**: lint, typecheck, Webpack production build, and 6 Playwright tests pass; no secrets or real service keys committed.

## Milestone 2 — Database and identity (not started)
- Create initial migrations for profiles, projects, memberships, tasks, assignees, shows and policies.
- Configure Auth session handling, protected Admin routing, and RLS.
- **Exit**: role and cross-project access cases verified against database policies.

## Milestone 3 — Projects and tasks
- Implement server-validated CRUD, assignment, checklist, comments, activity history, list/Kanban, filters and dashboard summaries.
- **Exit**: real persisted flows and authorization tests pass.

## Milestone 4 — Shows and events
- Implement shows, team, project/task links, production links, expenses and calendar/agenda.
- **Exit**: show preparation workflow and finance visibility verified.

## Milestone 5 — Catalog and inventory
- Implement product/variant management, stock ledger, reservations and safe adjustments.
- **Exit**: concurrent stock and audit behavior verified.

## Milestone 6 — Store and orders
- Implement public catalog, details, cart, checkout, order lookup, payment review and fulfillment.
- Scope depends on confirmed payment, shipping, store domain, reservation and customer privacy decisions.
- **Exit**: duplicate checkout, oversell, cancellation, payment, and order-history cases verified.

## Milestone 7 — Production readiness
- Responsive/accessibility review, permission and security review, end-to-end tests, backup/recovery plan, operational monitoring.
- Production setup/deployment only after owner approval.

## Dependencies and gates
No Supabase project, Vercel deployment, payment provider, or paid service is to be created/activated until the owner approves the cost and account scope. Product decisions that can safely wait remain recorded in `DECISIONS.md`.
