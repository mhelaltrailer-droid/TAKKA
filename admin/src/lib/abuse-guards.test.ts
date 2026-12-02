import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createMemoryRateLimiter } from "./rate-limit";
import {
  ABUSE_LIMITS,
  buildOrderFingerprint,
  checkUploadRateLimit,
  createRecentOrderStore,
  pendingOrdersExceeded,
  readIdempotencyKey,
  recentOrderKey,
} from "./abuse-guards";

describe("pendingOrdersExceeded", () => {
  it("blocks at the configured cap and leaves room below it", () => {
    assert.equal(pendingOrdersExceeded(4, 5), false);
    assert.equal(pendingOrdersExceeded(5, 5), true);
    assert.equal(
      pendingOrdersExceeded(ABUSE_LIMITS.maxPendingOrdersPerCustomer),
      true,
    );
  });
});

describe("recent order idempotency store", () => {
  it("returns the same order within the window and expires afterwards", () => {
    const store = createRecentOrderStore(2_000);
    const start = 1_000_000;
    const key = recentOrderKey("user-1", "abc");
    assert.equal(store.get(key, start), null);
    store.set(
      key,
      { orderId: "o1", orderNumber: "TK-1", status: "PENDING_KITCHEN_APPROVAL" },
      start,
    );
    assert.equal(store.get(key, start + 500)?.orderId, "o1");
    assert.equal(store.get(key, start + 2_001), null);
  });
});

describe("buildOrderFingerprint", () => {
  it("is stable regardless of item order", () => {
    const base = {
      customerId: "c1",
      kitchenId: "k1",
      deliveryType: "DELIVERY",
      customerAddressId: "a1",
    };
    const left = buildOrderFingerprint({
      ...base,
      items: [
        { menuItemId: "m2", menuItemSizeId: "s2", quantity: 1 },
        { menuItemId: "m1", menuItemSizeId: null, quantity: 2 },
      ],
    });
    const right = buildOrderFingerprint({
      ...base,
      items: [
        { menuItemId: "m1", menuItemSizeId: null, quantity: 2 },
        { menuItemId: "m2", menuItemSizeId: "s2", quantity: 1 },
      ],
    });
    assert.equal(left, right);
    assert.notEqual(
      left,
      buildOrderFingerprint({
        ...base,
        items: [{ menuItemId: "m1", menuItemSizeId: null, quantity: 3 }],
      }),
    );
  });
});

describe("readIdempotencyKey", () => {
  it("prefers the Idempotency-Key header, then the body clientRequestId", () => {
    const fromHeader = readIdempotencyKey(
      new Request("https://takka.example/api/orders", {
        method: "POST",
        headers: { "Idempotency-Key": " header-1 " },
      }),
      { clientRequestId: "body-1" },
    );
    assert.equal(fromHeader, "header-1");

    const fromBody = readIdempotencyKey(
      new Request("https://takka.example/api/orders", { method: "POST" }),
      { clientRequestId: " body-2 " },
    );
    assert.equal(fromBody, "body-2");
  });
});

describe("checkUploadRateLimit", () => {
  it("blocks a noisy IP before checking the user bucket", () => {
    const ipLimiter = createMemoryRateLimiter({ limit: 1, windowMs: 60_000 });
    const userLimiter = createMemoryRateLimiter({ limit: 10, windowMs: 60_000 });
    const start = 5_000;
    assert.equal(
      ipLimiter.check("1.1.1.1", start).allowed,
      true,
    );
    const blocked = checkUploadRateLimit({
      ipLimiter,
      userLimiter,
      ip: "1.1.1.1",
      userId: "user-1",
      now: start + 10,
    });
    assert.equal(blocked.allowed, false);
  });
});
