---
name: Restaurant owner RBAC quirk
description: requireRole() now bypasses for super_admin; restaurant_owner is scoped to their own restaurant via ownerId checks.
---

`requireRole(...roles)` in `artifacts/api-server/src/middlewares/auth.ts` bypasses the check entirely when `user.role === "super_admin"` — super_admin always passes regardless of which roles are listed. This was previously NOT the case (a stale version of this note said `super_admin` failed `requireRole("admin")`); it was fixed because core seeded/admin accounts use `super_admin` and were being wrongly blocked from admin-only routes.

**Why:** Admin/super_admin should always have full CRUD everywhere. `restaurant_owner` accounts must stay scoped to only their own restaurant (via `ownerId` checks, e.g. in `restaurants.ts`/`assertOwnsRestaurant`) and must NOT be able to create new restaurants — that stays admin-only by design.

**How to apply:** When adding new admin-gated routes, use `requireRole("admin")` (or similar) freely — `super_admin` will pass automatically. For restaurant-scoped resources (menu items, product sizes/supplements, etc.), gate with an ownership check (`assertOwnsRestaurant`) that also allows admin/super_admin through, not a plain role check.
