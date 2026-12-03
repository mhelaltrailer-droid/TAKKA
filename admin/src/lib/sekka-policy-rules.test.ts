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
    assert.equal(SEKKA_POLICY_DEFAULTS.deliveryCodeMaxAttempts, 5);
    assert.equal(SEKKA_POLICY_DEFAULTS.deliveryCodeLockMinutes, 15);
    assert.equal(SEKKA_POLICY_DEFAULTS.courierMaxActiveJobs, 1);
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

  it("bounds the delivery-code and active-job numbers", () => {
    assert.equal(parseSekkaPolicyInput({ ...valid, deliveryCodeMaxAttempts: "0" }).ok, false);
    assert.equal(parseSekkaPolicyInput({ ...valid, deliveryCodeLockMinutes: "2000" }).ok, false);
    assert.equal(parseSekkaPolicyInput({ ...valid, courierMaxActiveJobs: "6" }).ok, false);
    assert.equal(parseSekkaPolicyInput({ ...valid, courierMaxActiveJobs: "2" }).ok, true);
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

describe("food-safety pledge policy", () => {
  const valid = { ...SEKKA_POLICY_DEFAULTS };

  it("is optional by default", () => {
    assert.equal(SEKKA_POLICY_DEFAULTS.foodSafetyPledgeRequired, false);
    assert.equal(SEKKA_POLICY_DEFAULTS.foodSafetyPledgeVersion, 1);
    assert.equal(SEKKA_POLICY_DEFAULTS.foodSafetyPledgeText, "");
  });

  it("parses the switch, the version and a trimmed text", () => {
    const result = parseSekkaPolicyInput({
      ...valid,
      foodSafetyPledgeRequired: "on",
      foodSafetyPledgeVersion: "3",
      foodSafetyPledgeText: "  نص  ",
    });
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.value.foodSafetyPledgeRequired, true);
      assert.equal(result.value.foodSafetyPledgeVersion, 3);
      assert.equal(result.value.foodSafetyPledgeText, "نص");
    }
  });

  it("rejects a bad version and an over-long text", () => {
    assert.equal(
      parseSekkaPolicyInput({ ...valid, foodSafetyPledgeVersion: "0" }).ok,
      false,
    );
    assert.equal(
      parseSekkaPolicyInput({ ...valid, foodSafetyPledgeText: "x".repeat(2001) }).ok,
      false,
    );
  });
});

describe("enabledVehicleTypes", () => {
  it("defaults to bicycle + motorcycle only", () => {
    assert.deepEqual(SEKKA_POLICY_DEFAULTS.enabledVehicleTypes, [
      "motorcycle",
      "bicycle",
    ]);
  });

  it("keeps the defaults when the key is missing", () => {
    const { enabledVehicleTypes: _unused, ...rest } = SEKKA_POLICY_DEFAULTS;
    void _unused;
    const result = parseSekkaPolicyInput(rest);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.deepEqual(result.value.enabledVehicleTypes, ["motorcycle", "bicycle"]);
    }
  });

  it("lets the admin enable walking and car, drops unknown ids, keeps order", () => {
    const result = parseSekkaPolicyInput({
      ...SEKKA_POLICY_DEFAULTS,
      enabledVehicleTypes: ["car", "boat", "bicycle", "bicycle", "walking"],
    });
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.deepEqual(result.value.enabledVehicleTypes, ["bicycle", "walking", "car"]);
    }
  });

  it("refuses to disable every type", () => {
    assert.equal(
      parseSekkaPolicyInput({ ...SEKKA_POLICY_DEFAULTS, enabledVehicleTypes: [] }).ok,
      false,
    );
    assert.equal(
      parseSekkaPolicyInput({ ...SEKKA_POLICY_DEFAULTS, enabledVehicleTypes: ["boat"] }).ok,
      false,
    );
  });
});
