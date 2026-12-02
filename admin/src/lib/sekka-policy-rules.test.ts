import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  SEKKA_POLICY_DEFAULTS,
  parseSekkaPolicyInput,
} from "./sekka-policy-rules";

describe("SEKKA_POLICY_DEFAULTS", () => {
  it("starts with the courier service and signup OFF and the agreed numbers", () => {
    assert.equal(SEKKA_POLICY_DEFAULTS.sekkaEnabled, false);
    assert.equal(SEKKA_POLICY_DEFAULTS.courierSignupEnabled, false);
    assert.equal(SEKKA_POLICY_DEFAULTS.referralRequireCode, true);
    assert.equal(SEKKA_POLICY_DEFAULTS.referralDefaultMaxUses, 10);
    assert.equal(SEKKA_POLICY_DEFAULTS.kitchenIdWarnAfterOrders, 20);
    assert.equal(SEKKA_POLICY_DEFAULTS.kitchenIdBlockAfterOrders, 25);
  });
});

describe("parseSekkaPolicyInput", () => {
  const valid = { ...SEKKA_POLICY_DEFAULTS };

  it("accepts the defaults and form-style strings", () => {
    const result = parseSekkaPolicyInput({
      ...valid,
      sekkaEnabled: "on",
      referralDefaultMaxUses: "12",
    });
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.value.sekkaEnabled, true);
      assert.equal(result.value.referralDefaultMaxUses, 12);
    }
  });

  it("rejects non-integers and out-of-range numbers", () => {
    assert.equal(
      parseSekkaPolicyInput({ ...valid, referralDefaultMaxUses: "0" }).ok,
      false,
    );
    assert.equal(
      parseSekkaPolicyInput({ ...valid, kitchenIdWarnAfterOrders: "2.5" }).ok,
      false,
    );
    assert.equal(
      parseSekkaPolicyInput({ ...valid, referralMaxSignupsPerHour: "" }).ok,
      false,
    );
  });

  it("requires the block threshold to be above the warning threshold", () => {
    const result = parseSekkaPolicyInput({
      ...valid,
      kitchenIdWarnAfterOrders: "25",
      kitchenIdBlockAfterOrders: "25",
    });
    assert.equal(result.ok, false);
  });
});
