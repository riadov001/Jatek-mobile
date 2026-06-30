---
name: Live tracking — driver location sharing scope
description: Who can see a driver's live location, and the lat/lng schema limitation that bounds map features.
---
- Only `driversTable.latitude/longitude` exist in the DB schema — there are no lat/lng columns for restaurants or delivery destinations. Any map feature (driver self-view, merchant view, customer view, admin tracking) can only plot the driver's dot; no route line or destination pin is possible without a schema change.
- `GET /api/drivers/:id/location` auth was extended (in `artifacts/api-server/src/routes/drivers.ts`) to allow restaurant_owner/manager/employee to view a driver's location when their restaurant has an active order (`ready`/`picked_up`/`en_route`) assigned to that driver — previously only the rider/admin could see it.
- The `/api/events` SSE endpoint has no per-channel authorization beyond `requireAuth` — any authenticated user can subscribe to any channel name (e.g. `order:{id}`, `admin_tracking`). Channel names act as an obscurity boundary, not an ACL.

**Why:** Discovered while wiring "live order tracking" into both the admin dashboard and customer/merchant/driver mobile apps — avoids re-deriving this each time tracking features are extended.

**How to apply:** Before building a new map/location feature, check this file first instead of re-investigating the schema or SSE auth model.
