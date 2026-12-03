import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ApprovalStatus } from "@prisma/client";

import { evaluateKitchenForCheckout } from "./checkout-quote";
import { ORDER_BUSY_ERROR, ORDER_CLOSED_ERROR } from "./kitchen-order-rules";

describe("evaluateKitchenForCheckout", () => {
  const base = {
    id: "kit-1",
    approvalStatus: ApprovalStatus.APPROVED,
    availabilityStatus: "OPEN" as const,
    suspendedAt: null as Date | null,
  };

  it("allows an approved, open, unsuspended kitchen", () => {
    const kitchen = evaluateKitchenForCheckout(base);
    assert.equal(kitchen.orderable, true);
    assert.equal(kitchen.suspended, false);
    assert.equal(kitchen.message, null);
  });

  it("rejects a kitchen suspended by admin (shown as busy, not orderable)", () => {
    const kitchen = evaluateKitchenForCheckout({
      ...base,
      suspendedAt: new Date("2026-12-03T10:00:00.000Z"),
    });
    assert.equal(kitchen.orderable, false);
    assert.equal(kitchen.suspended, true);
    assert.equal(kitchen.message, ORDER_BUSY_ERROR);
  });

  it("rejects unapproved or rejected kitchens with the unavailability message", () => {
    for (const approvalStatus of [
      ApprovalStatus.PENDING,
      ApprovalStatus.REJECTED,
    ] as const) {
      const kitchen = evaluateKitchenForCheckout({
        ...base,
        approvalStatus,
      });
      assert.equal(kitchen.orderable, false);
      assert.equal(kitchen.suspended, false);
      assert.equal(kitchen.message, "هذا المطبخ غير متاح للطلبات حاليًا.");
    }
  });

  it("rejects busy and closed kitchens", () => {
    const busy = evaluateKitchenForCheckout({
      ...base,
      availabilityStatus: "BUSY",
    });
    assert.equal(busy.orderable, false);
    assert.equal(busy.message, ORDER_BUSY_ERROR);

    const closed = evaluateKitchenForCheckout({
      ...base,
      availabilityStatus: "CLOSED",
    });
    assert.equal(closed.orderable, false);
    assert.equal(closed.message, ORDER_CLOSED_ERROR);
  });
});
