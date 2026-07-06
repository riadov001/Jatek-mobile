---
name: Restaurant owner RBAC quirk
description: requireRole("admin") does not match the "super_admin" role; use a literal "admin"-role account for restaurant admin actions.
---

`requireRole(...roles)` in `artifacts/api-server/src/middlewares/auth.ts` only allows exact string matches against `user.role` (plus a special "other" role inheritance case). It does NOT treat `super_admin` as satisfying `requireRole("admin")`.

**Why:** Core seeded accounts (`ensureCoreAccounts`) are created with role `super_admin`, so using that account to hit admin-only routes like `POST /restaurants` or `DELETE /restaurants/:id` fails with 403 "Forbidden: insufficient permissions" even though it's the top account.

**How to apply:** When you need to perform admin-only actions (e.g. creating a restaurant and assigning `ownerId`), register/use a user with the literal role `"admin"` (e.g. via `POST /api/auth/register` with `"role":"admin"`), not `super_admin`. `restaurant_owner` accounts already have correct scoping via `ownerId` checks in `restaurants.ts` — they can PATCH/read stats on their own restaurant but cannot create or delete restaurants (admin-only) by design.
