---
name: SSE Auth Pattern
description: How SSE endpoints handle auth since EventSource cannot set custom headers.
---
The `decodeUser()` function in `artifacts/api-server/src/middlewares/auth.ts` checks both `Authorization: Bearer <token>` header and `?token=<token>` query parameter.

**Why:** Browser `EventSource` API does not support custom headers. To authenticate SSE connections, the client must pass the JWT as `?token=<jwt>` in the URL.

**How to apply:** Any SSE EventSource URL in frontend code should append `?token=${localStorage.getItem("jatek_backend_token")}`. The existing `requireAuth` middleware handles both paths transparently.
