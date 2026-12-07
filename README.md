# YEW OS

YEW OS is a modular web application for YEW band operations and merchandise commerce. It combines a private admin workspace with a public store, backed by shared application services and PostgreSQL data.

## MVP scope

- Dashboard
- Projects and tasks
- Shows and events
- Merch catalog and variants
- Orders and payments
- Inventory and stock reservations

## Planned stack

Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Supabase (PostgreSQL, Auth, Storage), Vercel, GitHub, and Playwright. This is the approved direction; exact package versions and environment setup will be pinned during the application scaffold milestone after compatibility checks.

## Project status

Milestone 1 provides a clickable local UI prototype for YEW Admin and YEW Store. Prototype edits live in browser `localStorage`; there is no backend, authentication, real checkout, payment, or external service connection yet. See [Progress](docs/PROGRESS.md) and [Implementation Plan](docs/IMPLEMENTATION_PLAN.md).

## Run locally

Requirements: Node.js 20.9 or later and pnpm.

```bash
pnpm install
pnpm dev
```

Open `http://localhost:3000`. Choose **Admin** or **Store** from the landing page. Use **Reset demo data** in Admin Settings to restore the sample dataset.

```bash
pnpm lint
pnpm typecheck
pnpm build
pnpm test:e2e
```

## Documentation

- [Project brief](docs/PROJECT_BRIEF.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Database schema](docs/DATABASE_SCHEMA.md)
- [Implementation plan](docs/IMPLEMENTATION_PLAN.md)
- [Decisions](docs/DECISIONS.md)
- [Progress](docs/PROGRESS.md)

## Safety

Never commit secrets. Keep production deployment and paid services behind explicit owner approval. Inventory and checkout rules must be enforced server-side and transactionally.
