import { db } from "@/lib/db";
import {
  rawFirebaseServiceAccountJson,
  readFirebaseServiceAccount,
} from "@/lib/push-message";
import {
  deliverNotificationPush,
  type FcmMulticastMessage,
  type FcmMulticastResult,
  type PushDeps,
  type SendNotificationPushInput,
} from "@/lib/push-send";
import { getPushSettings } from "@/lib/push-settings-store";

export type { SendNotificationPushInput } from "@/lib/push-send";

type MessagingClient = {
  sendEachForMulticast: (
    message: FcmMulticastMessage,
  ) => Promise<FcmMulticastResult>;
};

let messagingClient: MessagingClient | null = null;
let warnedUnusable = false;

async function getMessagingClient(): Promise<MessagingClient | null> {
  if (messagingClient) {
    return messagingClient;
  }

  const account = readFirebaseServiceAccount();
  if (!account) {
    return null;
  }

  const { cert, getApps, initializeApp } = await import("firebase-admin/app");
  const { getMessaging } = await import("firebase-admin/messaging");

  if (getApps().length === 0) {
    initializeApp({
      credential: cert({
        projectId: account.projectId,
        clientEmail: account.clientEmail,
        privateKey: account.privateKey,
      }),
    });
  }

  messagingClient = getMessaging();
  return messagingClient;
}

const defaultDeps: PushDeps = {
  isConfigured: () => {
    if (readFirebaseServiceAccount()) {
      return true;
    }
    // Log once (never the value) so a wrong secret is easy to spot in Render logs.
    if (rawFirebaseServiceAccountJson() && !warnedUnusable) {
      warnedUnusable = true;
      console.error(
        "[fcm] Firebase service account env is set but is not a usable service account. Push skipped.",
      );
    }
    return false;
  },
  getSettings: getPushSettings,
  findRecipient: async (userId) => {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: {
        role: true,
        devicePushTokens: { select: { token: true } },
      },
    });
    if (!user) {
      return null;
    }
    return {
      role: user.role,
      tokens: user.devicePushTokens.map((row) => row.token),
    };
  },
  deleteTokens: async (tokens) => {
    await db.devicePushToken.deleteMany({ where: { token: { in: tokens } } });
  },
  sendMulticast: async (message) => {
    const client = await getMessagingClient();
    if (!client) {
      return { responses: [] };
    }
    return client.sendEachForMulticast(message);
  },
};

/**
 * Sends an FCM notification for an in-app notification that was already stored.
 * Never throws; see deliverNotificationPush.
 */
export async function sendNotificationPush(input: SendNotificationPushInput) {
  await deliverNotificationPush(input, defaultDeps);
}
