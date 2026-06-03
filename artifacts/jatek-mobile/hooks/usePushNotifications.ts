/**
 * usePushNotifications — push notification support for order status changes.
 *
 * Split into two concerns:
 *  - useNotificationSetup(): requests permissions, registers global tap listener,
 *    and registers the Expo push token with the server (for remote push).
 *    Call once at app root (_layout.tsx).
 *  - scheduleOrderStatusNotification(): standalone async utility.
 *    Call from any screen when the order status changes (local fallback).
 */
import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import { router } from "expo-router";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";

import { getAuthToken, apiBase } from "@/lib/api";

// expo-notifications no longer supports push in Expo Go (SDK 53+). Calling
// setNotificationHandler / getPermissionsAsync there logs scary warnings or
// silently rejects — neither should ever crash the JS bundle ("écran bleu").
const isExpoGo = Constants.appOwnership === "expo";

const STATUS_LABELS: Record<string, { title: string; body: string }> = {
  accepted:   { title: "Commande acceptée ✅",   body: "Le restaurant a confirmé votre commande." },
  preparing:  { title: "En préparation 🍳",       body: "Le chef est aux fourneaux !" },
  ready:      { title: "Commande prête 🛍️",      body: "Un livreur va bientôt récupérer votre commande." },
  picked_up:  { title: "En route 🛵",              body: "Votre livreur est en chemin vers vous." },
  delivered:  { title: "Commande livrée 🎉",       body: "Bon appétit ! N'oubliez pas de noter votre expérience." },
  cancelled:  { title: "Commande annulée ❌",      body: "Votre commande a été annulée." },
};

if (!isExpoGo) {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  } catch (err) {
    console.warn("[notifications] setNotificationHandler failed:", err);
  }
}

/**
 * Register the Expo push token with the backend so the server can send
 * remote push notifications. Safe to call multiple times — deduped by the server.
 */
async function registerPushTokenWithServer(token: string): Promise<void> {
  try {
    const authToken = await getAuthToken();
    if (!authToken) return;

    await fetch(`${apiBase}/api/users/me/push-token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ token }),
    });
  } catch (err) {
    console.warn("[notifications] failed to register push token with server:", err);
  }
}

/**
 * Call once in the root layout to request permissions, listen for
 * notification taps app-wide, and register the Expo push token with the server.
 */
export function useNotificationSetup() {
  const listenerRef = useRef<Notifications.EventSubscription | null>(null);

  useEffect(() => {
    if (Platform.OS === "web") return;
    if (isExpoGo) return;

    (async () => {
      try {
        const { status: existing } = await Notifications.getPermissionsAsync();
        let finalStatus = existing;
        if (existing !== "granted") {
          const { status } = await Notifications.requestPermissionsAsync();
          finalStatus = status;
        }

        if (finalStatus === "granted") {
          // Get the Expo push token and register with our server
          const tokenData = await Notifications.getExpoPushTokenAsync({
            projectId: Constants.expoConfig?.extra?.eas?.projectId,
          });
          if (tokenData?.data) {
            await registerPushTokenWithServer(tokenData.data);
          }
        }
      } catch (err) {
        console.warn("[notifications] permission/token setup failed:", err);
      }
    })();

    try {
      listenerRef.current = Notifications.addNotificationResponseReceivedListener((response) => {
        const orderId = response.notification.request.content.data?.orderId as number | undefined;
        if (orderId) {
          router.push({ pathname: "/order/[id]", params: { id: String(orderId) } });
        }
      });
    } catch (err) {
      console.warn("[notifications] addListener failed:", err);
    }

    return () => {
      listenerRef.current?.remove();
    };
  }, []);
}

/**
 * Schedules an immediate local notification for an order status change.
 * Acts as a local fallback — the server also sends a remote push notification.
 * Safe to call on web (no-op).
 */
export async function scheduleOrderStatusNotification(status: string, orderId: number) {
  if (Platform.OS === "web") return;
  const info = STATUS_LABELS[status];
  if (!info) return;
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: info.title,
        body: info.body,
        data: { orderId },
        sound: true,
      },
      trigger: null,
    });
  } catch {
    // Ignore — local notification is best-effort
  }
}
