import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  canKitchenRequestCourier,
  checkDeliveryCode,
  customerCanSeeCourierPhone,
  generateDeliveryCode,
  kitchenManualStatusBlocked,
  toCustomerCourierView,
} from "./courier-job-rules";

describe("generateDeliveryCode", () => {
  it("is always 4 digits, zero padded", () => {
    assert.equal(generateDeliveryCode(() => 7), "0007");
    assert.equal(generateDeliveryCode(() => 9999), "9999");
    for (let i = 0; i < 50; i += 1) {
      assert.match(generateDeliveryCode(), /^[0-9]{4}$/);
    }
  });
});

describe("canKitchenRequestCourier", () => {
  const ok = {
    sekkaEnabled: true,
    deliveryType: "DELIVERY",
    orderStatus: "PREPARING",
    existingJobStatus: null,
    confirmFullPayment: true,
  } as const;

  it("allows a preparing delivery order once the full amount is confirmed", () => {
    assert.equal(canKitchenRequestCourier(ok), null);
  });

  it("blocks when the flag is off, pickup, wrong status, no confirmation, or already requested", () => {
    assert.ok(canKitchenRequestCourier({ ...ok, sekkaEnabled: false }));
    assert.ok(canKitchenRequestCourier({ ...ok, deliveryType: "PICKUP" }));
    assert.ok(canKitchenRequestCourier({ ...ok, orderStatus: "DEPOSIT_CONFIRMED" }));
    assert.ok(canKitchenRequestCourier({ ...ok, orderStatus: "OUT_FOR_DELIVERY" }));
    assert.ok(canKitchenRequestCourier({ ...ok, confirmFullPayment: false }));
    assert.ok(canKitchenRequestCourier({ ...ok, existingJobStatus: "OPEN" }));
    assert.ok(canKitchenRequestCourier({ ...ok, existingJobStatus: "DELIVERED" }));
  });

  it("lets the kitchen ask again after a cancelled job", () => {
    assert.equal(
      canKitchenRequestCourier({ ...ok, existingJobStatus: "CANCELLED" }),
      null,
    );
  });
});

describe("kitchenManualStatusBlocked", () => {
  it("stops the kitchen from skipping the courier code", () => {
    assert.ok(kitchenManualStatusBlocked("OUT_FOR_DELIVERY", "OPEN"));
    assert.ok(kitchenManualStatusBlocked("DELIVERED_BY_KITCHEN_OR_DRIVER", "PICKED_UP"));
    assert.equal(kitchenManualStatusBlocked("COMPLETED_AWAITING_CUSTOMER_CONFIRM", "DELIVERED"), null);
    assert.equal(kitchenManualStatusBlocked("OUT_FOR_DELIVERY", null), null);
    assert.equal(kitchenManualStatusBlocked("OUT_FOR_DELIVERY", "CANCELLED"), null);
  });
});

describe("checkDeliveryCode", () => {
  const now = new Date("2026-12-20T12:00:00Z");
  const base = {
    stored: "0427",
    attempts: 0,
    lockedUntil: null,
    now,
    maxAttempts: 3,
    lockMinutes: 15,
  };

  it("accepts the right code, including Arabic-Indic digits and spaces", () => {
    assert.deepEqual(checkDeliveryCode({ ...base, entered: "0427" }), { ok: true });
    assert.deepEqual(checkDeliveryCode({ ...base, entered: "٠٤٢٧" }), { ok: true });
    assert.deepEqual(checkDeliveryCode({ ...base, entered: " 04 27 " }), { ok: true });
  });

  it("counts wrong tries and locks at the limit", () => {
    const first = checkDeliveryCode({ ...base, entered: "1111" });
    assert.equal(first.ok, false);
    if (!first.ok) {
      assert.equal(first.reason, "WRONG");
      assert.equal(first.attempts, 1);
      assert.equal(first.remaining, 2);
    }
    const third = checkDeliveryCode({ ...base, attempts: 2, entered: "abc" });
    assert.equal(third.ok, false);
    if (!third.ok) {
      assert.equal(third.reason, "LOCKED");
      assert.equal(third.lockedUntil?.toISOString(), "2026-12-20T12:15:00.000Z");
    }
  });

  it("refuses even the right code while locked, then allows after the lock", () => {
    const lockedUntil = new Date("2026-12-20T12:10:00Z");
    const locked = checkDeliveryCode({ ...base, lockedUntil, entered: "0427" });
    assert.equal(locked.ok, false);
    const later = checkDeliveryCode({
      ...base,
      lockedUntil,
      now: new Date("2026-12-20T12:11:00Z"),
      entered: "0427",
    });
    assert.deepEqual(later, { ok: true });
  });
});

describe("customerCanSeeCourierPhone", () => {
  it("only while the courier holds an unfinished order", () => {
    assert.equal(customerCanSeeCourierPhone({ jobStatus: "ACCEPTED", orderStatus: "PREPARING" }), true);
    assert.equal(customerCanSeeCourierPhone({ jobStatus: "PICKED_UP", orderStatus: "OUT_FOR_DELIVERY" }), true);
    assert.equal(customerCanSeeCourierPhone({ jobStatus: "OPEN", orderStatus: "PREPARING" }), false);
    assert.equal(customerCanSeeCourierPhone({ jobStatus: "DELIVERED", orderStatus: "DELIVERED_BY_KITCHEN_OR_DRIVER" }), false);
    assert.equal(customerCanSeeCourierPhone({ jobStatus: "PICKED_UP", orderStatus: "CANCELLED_AFTER_DEPOSIT" }), false);
  });
});

describe("toCustomerCourierView", () => {
  const courier = { fullName: "مِنى", phoneNumber: "01012345678" };
  const job = (status: string) =>
    ({ status, deliveryCode: "0427", deliveryFee: { toString: () => "25" }, courier }) as never;

  it("shows the code but no courier before acceptance", () => {
    const v = toCustomerCourierView(job("OPEN"), "PREPARING" as never);
    assert.equal(v?.deliveryCode, "0427");
    assert.equal(v?.courierName, null);
    assert.equal(v?.courierPhone, null);
  });

  it("shows name + phone while the courier holds the order", () => {
    const v = toCustomerCourierView(job("PICKED_UP"), "OUT_FOR_DELIVERY" as never);
    assert.equal(v?.courierName, "مِنى");
    assert.equal(v?.courierPhone, "01012345678");
    assert.equal(v?.deliveryFee, "25");
  });

  it("hides phone and code once delivered, and everything when cancelled", () => {
    const v = toCustomerCourierView(job("DELIVERED"), "DELIVERED_BY_KITCHEN_OR_DRIVER" as never);
    assert.equal(v?.courierPhone, null);
    assert.equal(v?.deliveryCode, null);
    assert.equal(v?.courierName, "مِنى");
    assert.equal(toCustomerCourierView(job("CANCELLED"), "PREPARING" as never), null);
    assert.equal(toCustomerCourierView(null, "PREPARING" as never), null);
  });
});
