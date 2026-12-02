import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  DEFAULT_FOOD_SAFETY_PLEDGE_TEXT,
  foodSafetyPledgeState,
} from "./food-safety-pledge";

const policy = {
  foodSafetyPledgeRequired: false,
  foodSafetyPledgeVersion: 1,
  foodSafetyPledgeText: "",
};

describe("foodSafetyPledgeState", () => {
  it("needs acceptance but never blocks while the policy is optional", () => {
    const s = foodSafetyPledgeState(policy, {
      foodSafetyPledgeAcceptedAt: null,
      foodSafetyPledgeVersion: null,
    });
    assert.equal(s.needsAcceptance, true);
    assert.equal(s.blocksOrders, false);
    assert.equal(s.text, DEFAULT_FOOD_SAFETY_PLEDGE_TEXT);
  });

  it("blocks only when required and not accepted", () => {
    const s = foodSafetyPledgeState(
      { ...policy, foodSafetyPledgeRequired: true },
      { foodSafetyPledgeAcceptedAt: null, foodSafetyPledgeVersion: null },
    );
    assert.equal(s.blocksOrders, true);
  });

  it("is satisfied by the current version", () => {
    const s = foodSafetyPledgeState(
      { ...policy, foodSafetyPledgeRequired: true },
      {
        foodSafetyPledgeAcceptedAt: new Date("2026-12-02T10:00:00Z"),
        foodSafetyPledgeVersion: 1,
      },
    );
    assert.equal(s.needsAcceptance, false);
    assert.equal(s.blocksOrders, false);
    assert.equal(s.acceptedAt, "2026-12-02T10:00:00.000Z");
  });

  it("asks again when the admin raises the version", () => {
    const s = foodSafetyPledgeState(
      { ...policy, foodSafetyPledgeRequired: true, foodSafetyPledgeVersion: 2 },
      {
        foodSafetyPledgeAcceptedAt: new Date("2026-12-02T10:00:00Z"),
        foodSafetyPledgeVersion: 1,
      },
    );
    assert.equal(s.needsAcceptance, true);
    assert.equal(s.blocksOrders, true);
  });

  it("uses the admin text when written", () => {
    const s = foodSafetyPledgeState(
      { ...policy, foodSafetyPledgeText: "  نصي  " },
      { foodSafetyPledgeAcceptedAt: null, foodSafetyPledgeVersion: null },
    );
    assert.equal(s.text, "نصي");
  });
});
