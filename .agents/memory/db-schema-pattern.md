---
name: DB Schema Changes Pattern
description: drizzle-kit push gets stuck on interactive prompts; direct SQL is safer.
---
Running `pnpm --filter @workspace/db run push` (drizzle-kit push) can hang on interactive prompts when adding constraints (e.g. unique constraints on existing data).

**Why:** drizzle-kit asks "truncate table?" interactively. In CI/automation this causes a deadlock.

**How to apply:** For additive changes (new columns, no constraint conflicts) use direct SQL: `ALTER TABLE <table> ADD COLUMN IF NOT EXISTS <col> <type>`. The `push-force` script uses `printf '\n' | drizzle-kit push --force` which answers prompts with newline (selects default "No").
