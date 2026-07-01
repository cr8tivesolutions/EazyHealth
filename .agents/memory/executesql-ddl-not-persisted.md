---
name: executeSql does not persist enum ALTER
description: The code_execution executeSql callback rolls back DDL like ALTER TYPE ADD VALUE; use the app's pg connection instead.
---

The `executeSql` callback in the code_execution sandbox does NOT durably persist
`ALTER TYPE ... ADD VALUE` (and likely other DDL). The value appears present when
you SELECT within the same call, but a later query shows `enum_range` reverted —
the change was rolled back / not committed.

**Why:** executeSql appears to wrap statements in a transaction that isn't
committed for DDL, so enum additions silently vanish. This wasted multiple
attempts when a notification insert kept failing with
`invalid input value for enum notification_type`.

**How to apply:** To add enum values (or run other DDL) that must persist for the
running server, run it through the app's own node-postgres `Pool` (autocommit),
executed from a package dir that has `pg` installed (e.g. `lib/db`):
```
node -e / .mjs using new pg.Pool({ connectionString: process.env.DATABASE_URL })
  .query("ALTER TYPE <t> ADD VALUE IF NOT EXISTS '<v>'")
```
Avoid `drizzle-kit push` when there is known enum drift (a DB enum value not in
schema) — push tries to recreate the enum and fails.
