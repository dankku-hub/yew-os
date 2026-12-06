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

The repository is at the architecture and planning foundation. No application code, database migrations, or production configuration exists yet. See [Progress](docs/PROGRESS.md) and [Implementation Plan](docs/IMPLEMENTATION_PLAN.md).

## Documentation

- [Project brief](docs/PROJECT_BRIEF.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Database schema](docs/DATABASE_SCHEMA.md)
- [Implementation plan](docs/IMPLEMENTATION_PLAN.md)
- [Decisions](docs/DECISIONS.md)
- [Progress](docs/PROGRESS.md)

## Safety

Never commit secrets. Keep production deployment and paid services behind explicit owner approval. Inventory and checkout rules must be enforced server-side and transactionally.
