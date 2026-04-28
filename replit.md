# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.

## Artifacts

### EazyHealth (`artifacts/eazyhealth`)
Healthcare navigation web app for Nigeria. React + TS + Tailwind + wouter + TanStack Query.

Features: landing page, JWT auth (login/register), patient dashboard, report upload + mock AI analysis, pharmacy finder (filter by city/state), medication reminders, virtual doctor consultations (browse 8 seeded Nigerian doctors, book by date/time/duration/reason, view list, cancel pending), admin dashboard (stats, user/report/pharmacy management, consultation management with status/meetingLink/adminNotes).

Auth wiring: `setAuthTokenGetter` is called in `src/main.tsx` so the API client attaches the JWT (stored in `localStorage["eazyhealth_token"]`) as a Bearer token on every request. Auth state is shared via `AuthProvider` context in `src/hooks/use-auth.tsx` so the layout header reflects login/logout immediately across all routes.

Admin login: `admin@eazyhealth.ng` / `Admin1234!`.

Important constraints:
- After OpenAPI spec changes always reset `lib/api-zod/src/index.ts` to a single `export * from "./generated/api";` line — orval emits an extra `api.schemas` re-export that doesn't exist as a separate file.
- Orval names body schemas with the operationId prefix — e.g. the admin consultation update body is `UpdateAdminConsultationBody`, not `UpdateConsultationBody`.
- Meeting links for consultations are validated server-side: must parse as a URL with `https:` scheme.
- Patient cancel only allowed while status is `pending`.
