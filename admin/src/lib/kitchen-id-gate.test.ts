import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { evaluateKitchenIdGate } from "./kitchen-id-gate";

const base = {
  enabled: true,
  hasId: false,
  warnAfterOrders: 20,
  blockAfterOrders: 25,
};

describe("evaluateKitchenIdGate", () => {
  it("is ok before the warning threshold", () => {
    assert.equal(evaluateKitchenIdGate({ ...base, completedOrders: 19 }).state, "ok");
  });

  it("warns from the warning threshold up to the block threshold", () => {
    const at20 = evaluateKitchenIdGate({ ...base, completedOrders: 20 });
    assert.equal(at20.state, "warn");
    assert.ok(at20.message);
    assert.equal(evaluateKitchenIdGate({ ...base, completedOrders: 24 }).state, "warn");
  });

  it("blocks from the block threshold", () => {
    const at25 = evaluateKitchenIdGate({ ...base, completedOrders: 25 });
    assert.equal(at25.state, "blocked");
    assert.equal(evaluateKitchenIdGate({ ...base, completedOrders: 100 }).state, "blocked");
  });

  it("an uploaded ID always clears the gate", () => {
    assert.equal(
      evaluateKitchenIdGate({ ...base, hasId: true, completedOrders: 100 }).state,
      "ok",
    );
  });

  it("does nothing when enforcement is switched off, and uses the admin numbers", () => {
    assert.equal(
      evaluateKitchenIdGate({ ...base, enabled: false, completedOrders: 100 }).state,
      "off",
    );
    assert.equal(
      evaluateKitchenIdGate({
        ...base,
        warnAfterOrders: 5,
        blockAfterOrders: 8,
        completedOrders: 8,
      }).state,
      "blocked",
    );
  });
});
