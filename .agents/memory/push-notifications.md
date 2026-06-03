---
name: Push Notifications Architecture
description: Expo push notifications — token storage, server SDK, bulk send pattern.
---
- **Token storage**: `users.expo_push_token TEXT` column (added via direct SQL ALTER TABLE).
- **Registration**: Mobile app calls `POST /api/users/me/push-token` with `{ token }` on startup via `usePushNotifications.ts`.
- **Server SDK**: `expo-server-sdk` installed in `@workspace/api-server`. `pushNotification(userId, title, body)` and `pushNotificationBulk(userIds[], type, title, body)` exported from `artifacts/api-server/src/routes/notifications.ts`.
- **Bulk send**: `POST /api/backend/notifications/send` sends both SMS (Brevo/fallback chain) and Expo push to resolved user IDs.

**Why:** Storing token per user in DB avoids a separate token registry and works naturally with existing RBAC/user lookup.
