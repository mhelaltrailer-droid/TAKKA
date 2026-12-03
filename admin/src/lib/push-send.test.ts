import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { NotificationType, UserRole } from "@prisma/client";

import {
  deliverNotificationPush,
  type FcmMulticastMessage,
  type PushDeps,
} from "./push-send";
import {
  TAKKA_KITCHEN_ORDERS_CHANNEL_ID,
  TAKKA_PUSH_CHANNEL_ID,
} from "./push-message";
import {
  PUSH_SETTINGS_DEFAULTS,
  isPushAllowed,
  parsePushSettingsInput,
  type PushSettingsValues,
} from "./push-settings";
import {
  MAX_TOKENS_PER_USER,
  parseRegisterBody,
  parseUnregisterBody,
  registerDeviceToken,
  unregisterDeviceToken,
  type DeviceTokenStore,
} from "./push-tokens";

function makeDeps(opts: {
  role?: UserRole;
  tokens?: string[];
  settings?: Partial<PushSettingsValues>;
  configured?: boolean;
  failWith?: Record<string, string>;
  throwOnSend?: boolean;
}) {
  const sent: FcmMulticastMessage[] = [];
  const deleted: string[][] = [];
  const errors: unknown[][] = [];
  const deps: PushDeps = {
    isConfigured: () => opts.configured ?? true,
    getSettings: async () => ({ ...PUSH_SETTINGS_DEFAULTS, ...opts.settings }),
    findRecipient: async () => ({
      role: opts.role ?? UserRole.CUSTOMER,
      tokens: opts.tokens ?? ["tok-aaaaaaaaaa"],
    }),
    deleteTokens: async (tokens) => {
      deleted.push(tokens);
    },
    sendMulticast: async (message) => {
      if (opts.throwOnSend) {
        throw new Error("boom");
      }
      sent.push(message);
      return {
        responses: message.tokens.map((token) =>
          opts.failWith?.[token]
            ? { success: false, error: { code: opts.failWith[token] } }
            : { success: true },
        ),
      };
    },
    logError: (...args) => {
      errors.push(args);
    },
  };
  return { deps, sent, deleted, errors };
}

const base = {
  userId: "u1",
  notificationId: "n1",
  orderId: "o1",
  type: NotificationType.ORDER,
  title: "t",
  body: "b",
};

describe("deliverNotificationPush", () => {
  it("is a no-op when Firebase is not configured", async () => {
    const { deps, sent } = makeDeps({ configured: false });
    await deliverNotificationPush(base, deps);
    assert.equal(sent.length, 0);
  });

  it("is a no-op when the user has no tokens", async () => {
    const { deps, sent } = makeDeps({ tokens: [] });
    await deliverNotificationPush(base, deps);
    assert.equal(sent.length, 0);
  });

  it("sends a normal push to a customer on the default channel", async () => {
    const { deps, sent } = makeDeps({});
    await deliverNotificationPush(base, deps);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].android.notification.channelId, TAKKA_PUSH_CHANNEL_ID);
    assert.equal(sent[0].data.route, "order_tracking");
    assert.equal(sent[0].data.orderId, "o1");
    assert.equal(sent[0].android.priority, "high");
  });

  it("sends a loud kitchen alert for a new order", async () => {
    const { deps, sent } = makeDeps({ role: UserRole.KITCHEN_OWNER });
    await deliverNotificationPush({ ...base, kind: "new_order" }, deps);
    assert.equal(sent.length, 1);
    assert.equal(
      sent[0].android.notification.channelId,
      TAKKA_KITCHEN_ORDERS_CHANNEL_ID,
    );
    assert.equal(sent[0].android.notification.sound, "new_order");
    assert.equal(sent[0].data.audience, "kitchen");
    assert.equal(sent[0].data.route, "kitchen_orders");
  });

  it("does not use the loud channel for a kitchen update that is not a new order", async () => {
    const { deps, sent } = makeDeps({ role: UserRole.KITCHEN_OWNER });
    await deliverNotificationPush(base, deps);
    assert.equal(sent[0].android.notification.channelId, TAKKA_PUSH_CHANNEL_ID);
  });

  it("respects the admin switches", async () => {
    const off = makeDeps({ settings: { pushEnabled: false } });
    await deliverNotificationPush(base, off.deps);
    assert.equal(off.sent.length, 0);

    const noKitchen = makeDeps({
      role: UserRole.KITCHEN_OWNER,
      settings: { kitchenNewOrderEnabled: false },
    });
    await deliverNotificationPush({ ...base, kind: "new_order" }, noKitchen.deps);
    assert.equal(noKitchen.sent.length, 0);

    const noCustomer = makeDeps({ settings: { customerUpdatesEnabled: false } });
    await deliverNotificationPush(base, noCustomer.deps);
    assert.equal(noCustomer.sent.length, 0);
  });

  it("routes a courier job alert to the job board even though couriers keep the CUSTOMER role", async () => {
    const { deps, sent } = makeDeps({ role: UserRole.CUSTOMER });
    await deliverNotificationPush(
      { ...base, orderId: null, type: NotificationType.SYSTEM, kind: "courier_job" },
      deps,
    );
    assert.equal(sent.length, 1);
    assert.equal(sent[0].data.audience, "courier");
    assert.equal(sent[0].data.route, "courier_jobs");
    assert.equal(sent[0].data.orderId, "");
    assert.equal(sent[0].data.kind, "courier_job");
    assert.equal(sent[0].android.notification.channelId, TAKKA_PUSH_CHANNEL_ID);
  });

  it("courier alerts follow their own admin switch and the master switch", async () => {
    const off = makeDeps({ settings: { courierJobAlertsEnabled: false } });
    await deliverNotificationPush({ ...base, kind: "courier_job" }, off.deps);
    assert.equal(off.sent.length, 0);

    const master = makeDeps({ settings: { pushEnabled: false } });
    await deliverNotificationPush({ ...base, kind: "courier_job" }, master.deps);
    assert.equal(master.sent.length, 0);

    // Customer switch does not silence couriers.
    const customerOff = makeDeps({ settings: { customerUpdatesEnabled: false } });
    await deliverNotificationPush({ ...base, kind: "courier_job" }, customerOff.deps);
    assert.equal(customerOff.sent.length, 1);
  });

  it("removes unregistered tokens and keeps the rest", async () => {
    const { deps, deleted, errors } = makeDeps({
      tokens: ["tok-good-1111", "tok-dead-2222", "tok-flaky-3333"],
      failWith: {
        "tok-dead-2222": "messaging/registration-token-not-registered",
        "tok-flaky-3333": "messaging/internal-error",
      },
    });
    await deliverNotificationPush(base, deps);
    assert.deepEqual(deleted, [["tok-dead-2222"]]);
    assert.equal(errors.length, 1);
  });

  it("never throws when sending fails", async () => {
    const { deps, errors } = makeDeps({ throwOnSend: true });
    await deliverNotificationPush(base, deps);
    assert.equal(errors.length, 1);
  });
});

describe("push settings", () => {
  it("treats missing checkbox keys as off", () => {
    const parsed = parsePushSettingsInput({ pushEnabled: true });
    assert.deepEqual(parsed.value, {
      pushEnabled: true,
      kitchenNewOrderEnabled: false,
      customerUpdatesEnabled: false,
      courierJobAlertsEnabled: false,
    });
  });

  it("master switch overrides the others", () => {
    const s = { ...PUSH_SETTINGS_DEFAULTS, pushEnabled: false };
    assert.equal(isPushAllowed(s, "kitchen", "new_order"), false);
    assert.equal(isPushAllowed(s, "customer"), false);
  });
});

describe("device token endpoints logic", () => {
  it("validates bodies", () => {
    assert.equal(parseRegisterBody({ token: "short" }), null);
    assert.deepEqual(parseRegisterBody({ token: "x".repeat(20) }), {
      token: "x".repeat(20),
      platform: "android",
    });
    assert.equal(parseRegisterBody({ token: "x".repeat(20), platform: "web" }), null);
    assert.equal(parseUnregisterBody({}), null);
    assert.equal(parseUnregisterBody({ token: "x".repeat(20) })?.token, "x".repeat(20));
  });

  it("upserts and trims tokens beyond the per-user cap", async () => {
    const calls: string[] = [];
    let trimmed: string[] = [];
    const store: DeviceTokenStore = {
      upsert: async (args) => {
        calls.push(`upsert:${args.create.userId}:${args.where.token}`);
      },
      findMany: async (args) => {
        assert.equal(args.skip, MAX_TOKENS_PER_USER);
        return [{ id: "old1" }, { id: "old2" }];
      },
      deleteMany: async (args) => {
        if ("id" in args.where) {
          trimmed = args.where.id.in;
        }
      },
    };
    await registerDeviceToken(store, "u1", { token: "tok-1234567890", platform: "android" });
    assert.deepEqual(calls, ["upsert:u1:tok-1234567890"]);
    assert.deepEqual(trimmed, ["old1", "old2"]);
  });

  it("unregister only deletes the caller's token", async () => {
    let where: unknown;
    const store = {
      deleteMany: async (args: { where: unknown }) => {
        where = args.where;
      },
    } as unknown as DeviceTokenStore;
    await unregisterDeviceToken(store, "u1", "tok-1234567890");
    assert.deepEqual(where, { token: "tok-1234567890", userId: "u1" });
  });
});
