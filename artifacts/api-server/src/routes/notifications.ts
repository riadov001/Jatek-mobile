import { Router, type IRouter } from "express";
import { db, notificationsTable, usersTable } from "@workspace/db";
import { eq, and, isNull, desc, inArray } from "drizzle-orm";
import { requireAuth, type AuthedRequest } from "../middlewares/auth";
import Expo, { type ExpoPushMessage } from "expo-server-sdk";

const router: IRouter = Router();
const expo = new Expo();

/** List my notifications (newest first, max 50) */
router.get("/notifications", requireAuth, async (req: AuthedRequest, res): Promise<void> => {
  const notifications = await db
    .select()
    .from(notificationsTable)
    .where(eq(notificationsTable.userId, req.userId!))
    .orderBy(desc(notificationsTable.createdAt))
    .limit(50);

  const unreadCount = notifications.filter((n) => !n.readAt).length;
  res.json({ notifications, unreadCount });
});

/** Mark a notification as read */
router.patch("/notifications/:id/read", requireAuth, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(req.params.id as string, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [notif] = await db
    .update(notificationsTable)
    .set({ readAt: new Date() })
    .where(and(eq(notificationsTable.id, id), eq(notificationsTable.userId, req.userId!)))
    .returning();

  if (!notif) { res.status(404).json({ error: "Notification not found" }); return; }
  res.json(notif);
});

/** Mark all my notifications as read */
router.patch("/notifications/read-all", requireAuth, async (req: AuthedRequest, res): Promise<void> => {
  await db
    .update(notificationsTable)
    .set({ readAt: new Date() })
    .where(and(eq(notificationsTable.userId, req.userId!), isNull(notificationsTable.readAt)));

  res.json({ success: true });
});

/** Delete a notification */
router.delete("/notifications/:id", requireAuth, async (req: AuthedRequest, res): Promise<void> => {
  const id = parseInt(req.params.id as string, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db
    .delete(notificationsTable)
    .where(and(eq(notificationsTable.id, id), eq(notificationsTable.userId, req.userId!)));
  res.json({ success: true });
});

export default router;

/**
 * Send Expo push notifications to a list of tokens.
 * Chunks them per Expo's API limit and ignores InvalidCredentials / DeviceNotRegistered
 * errors gracefully (they just mean the token is stale).
 */
async function sendExpoPushToTokens(
  tokens: string[],
  title: string,
  body: string,
  data?: Record<string, unknown>,
): Promise<void> {
  const validTokens = tokens.filter((t) => Expo.isExpoPushToken(t));
  if (validTokens.length === 0) return;

  const messages: ExpoPushMessage[] = validTokens.map((to) => ({
    to,
    title,
    body,
    data: data ?? {},
    sound: "default" as const,
    priority: "high" as const,
  }));

  const chunks = expo.chunkPushNotifications(messages);
  for (const chunk of chunks) {
    try {
      const tickets = await expo.sendPushNotificationsAsync(chunk);
      for (const ticket of tickets) {
        if (ticket.status === "error") {
          console.warn("[push] Expo ticket error:", ticket.message, ticket.details?.error);
        }
      }
    } catch (err) {
      console.error("[push] Expo chunk send failed:", err);
    }
  }
}

/**
 * Helper used by other routes to push a notification to a single user.
 * - Persists to DB (for notification center in-app)
 * - Sends Expo remote push if user has a token registered
 */
export async function pushNotification(
  userId: number,
  type: string,
  title: string,
  body: string,
  data?: Record<string, unknown>,
) {
  try {
    await db.insert(notificationsTable).values({ userId, type, title, body, data: data ?? null });
  } catch (e) {
    console.error("[notifications] DB insert failed", e);
  }

  try {
    const [user] = await db
      .select({ expoPushToken: usersTable.expoPushToken })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    if (user?.expoPushToken) {
      await sendExpoPushToTokens([user.expoPushToken], title, body, { ...data, type });
    }
  } catch (e) {
    console.error("[notifications] Expo push failed", e);
  }
}

/**
 * Bulk push to multiple user IDs. Used by the admin notifications/send endpoint.
 */
export async function pushNotificationBulk(
  userIds: number[],
  type: string,
  title: string,
  body: string,
  data?: Record<string, unknown>,
): Promise<void> {
  if (userIds.length === 0) return;

  try {
    const inserts = userIds.map((userId) => ({ userId, type, title, body, data: data ?? null }));
    await db.insert(notificationsTable).values(inserts);
  } catch (e) {
    console.error("[notifications] bulk DB insert failed", e);
  }

  try {
    const users = await db
      .select({ expoPushToken: usersTable.expoPushToken })
      .from(usersTable)
      .where(inArray(usersTable.id, userIds));

    const tokens = users.map((u) => u.expoPushToken).filter(Boolean) as string[];
    if (tokens.length > 0) {
      await sendExpoPushToTokens(tokens, title, body, { ...data, type });
    }
  } catch (e) {
    console.error("[notifications] bulk Expo push failed", e);
  }
}
