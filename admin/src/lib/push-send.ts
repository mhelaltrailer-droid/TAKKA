import type { NotificationType, UserRole } from "@prisma/client";

import {
  TAKKA_KITCHEN_ORDERS_CHANNEL_ID,
  TAKKA_KITCHEN_ORDERS_SOUND,
  TAKKA_PUSH_CHANNEL_ID,
  isStaleFcmTokenError,
  pushDestination,
} from "@/lib/push-message";
import { isPushAllowed, type PushSettingsValues } from "@/lib/push-settings";

export const MULTICAST_LIMIT = 500;

/**
 * `new_order` = loud kitchen alert on the dedicated channel.
 * `courier_job` = «سِكّة» alert to a courier (routes to the job board, not an order).
 */
export type PushKind = "new_order" | "courier_job";

export type FcmMulticastMessage = {
  tokens: string[];
  notification: { title: string; body: string };
  data: Record<string, string>;
  android: {
    priority: "high";
    notification: {
      channelId: string;
      sound: string;
      priority: "high" | "max";
      defaultSound: boolean;
    };
  };
};

export type FcmMulticastResult = {
  responses: Array<{
    success: boolean;
    error?: { code?: string; message?: string };
  }>;
};

export type PushDeps = {
  /** False when no usable service account is configured. */
  isConfigured: () => boolean;
  getSettings: () => Promise<PushSettingsValues>;
  findRecipient: (
    userId: string,
  ) => Promise<{ role: UserRole | null; tokens: string[] } | null>;
  deleteTokens: (tokens: string[]) => Promise<void>;
  sendMulticast: (message: FcmMulticastMessage) => Promise<FcmMulticastResult>;
  logError?: (...args: unknown[]) => void;
};

export type SendNotificationPushInput = {
  userId: string;
  notificationId: string;
  orderId?: string | null;
  type: NotificationType;
  title: string;
  body: string;
  kind?: PushKind | null;
};

export function buildAndroidConfig(loud: boolean) {
  return {
    priority: "high" as const,
    notification: loud
      ? {
          channelId: TAKKA_KITCHEN_ORDERS_CHANNEL_ID,
          sound: TAKKA_KITCHEN_ORDERS_SOUND,
          priority: "max" as const,
          defaultSound: false,
        }
      : {
          channelId: TAKKA_PUSH_CHANNEL_ID,
          sound: "default",
          priority: "high" as const,
          defaultSound: true,
        },
  };
}

/**
 * Sends an FCM push for a notification that was already stored. Never throws:
 * missing config, switches off, no tokens, and send errors are all no-ops so the
 * database + Pusher notification path is never affected.
 */
export async function deliverNotificationPush(
  input: SendNotificationPushInput,
  deps: PushDeps,
) {
  const logError = deps.logError ?? console.error;
  try {
    if (!deps.isConfigured()) {
      return;
    }

    const recipient = await deps.findRecipient(input.userId);
    if (!recipient || recipient.tokens.length === 0) {
      return;
    }

    const kind = input.kind ?? null;
    // Couriers keep the CUSTOMER role, so the caller says it is a courier alert.
    const destination =
      kind === "courier_job"
        ? { audience: "courier" as const, route: "courier_jobs" as const }
        : pushDestination({
            role: recipient.role,
            type: input.type,
            orderId: input.orderId,
          });
    const settings = await deps.getSettings();
    if (!isPushAllowed(settings, destination.audience, kind)) {
      return;
    }

    const loud = destination.audience === "kitchen" && kind === "new_order";
    const data = {
      audience: destination.audience,
      route: destination.route,
      orderId: input.orderId ?? "",
      type: input.type,
      notificationId: input.notificationId,
      title: input.title,
      body: input.body,
      kind: kind ?? "",
    };

    const stale: string[] = [];
    for (let i = 0; i < recipient.tokens.length; i += MULTICAST_LIMIT) {
      const chunk = recipient.tokens.slice(i, i + MULTICAST_LIMIT);
      const result = await deps.sendMulticast({
        tokens: chunk,
        notification: { title: input.title, body: input.body },
        data,
        android: buildAndroidConfig(loud),
      });
      result.responses.forEach((item, index) => {
        if (item.success) {
          return;
        }
        if (isStaleFcmTokenError(item.error?.code, item.error?.message)) {
          const token = chunk[index];
          if (token) {
            stale.push(token);
          }
          return;
        }
        logError("[fcm] send failed", item.error?.code ?? "unknown");
      });
    }

    if (stale.length > 0) {
      await deps.deleteTokens(stale);
    }
  } catch (error) {
    logError("[fcm] notification push skipped", error);
  }
}
