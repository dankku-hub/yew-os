# YEW OS · Show

Use `release/show` for the team site and `feat/interactive-ui-prototype` for full-app development. The two versions share history. This branch limits navigation and routes while retaining other module source for later integration.

## Local checks

Install dependencies with the locked pnpm version and run `pnpm install --frozen-lockfile`. With no workspace secrets configured, run `pnpm exec playwright test show-release.spec.ts workspace.spec.ts show-finance.spec.ts --workers=1` against an isolated local server on port 3000. The full prototype suite expects modules intentionally unavailable here.

## Before going live

- Follow [workspace setup](WORKSPACE_SETUP.md). Set the production origin and both OAuth callback allowlists. Supply secrets through the host. Never commit environment files.
- Use a separate Supabase project and test calendar for development. The original local checkout may still point to the existing workspace. Check its target before writing. A Git branch does not isolate data.
- Back up the database and private photo storage separately. Verify applied migrations before running new ones. Test Google login, Team visibility, Admin access, saving a show, finance, photos and Calendar with authorized test accounts.
- Deploy only reviewed revisions of this branch to the team domain. Keep preview deployments away from live credentials and scheduled sync.

## Upgrading the same site

Bring Show fixes back into development as focused commits. For a larger release, create a staging branch from the current Show release, merge the reviewed full-app changes, and explicitly restore only the routes and navigation intended for launch. Test with staging data first. Keep schema changes backward compatible, preserve show IDs and existing auth and storage, and verify the previous build still works. Deploy to the same host project and domain with the existing production workspace settings. Retain the previous deployment for rollback. A code rollback does not undo database changes.
