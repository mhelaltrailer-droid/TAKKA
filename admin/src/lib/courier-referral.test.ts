import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  effectiveMaxUses,
  generateReferralCode,
  hashNationalId,
  normalizeNationalId,
  normalizeReferralCode,
  placeInTree,
  uplineIds,
} from "./courier-referral";

describe("referral codes", () => {
  it("generates codes that normalize back to themselves", () => {
    for (let i = 0; i < 50; i += 1) {
      const code = generateReferralCode();
      assert.match(code, /^SK-[A-HJ-NP-Z2-9]{6}$/);
      assert.equal(normalizeReferralCode(code), code);
    }
  });

  it("normalizes case, spaces, and a missing prefix", () => {
    assert.equal(normalizeReferralCode(" sk-7h3k9q "), "SK-7H3K9Q");
    assert.equal(normalizeReferralCode("7h3k9q"), "SK-7H3K9Q");
    assert.equal(normalizeReferralCode("SK7H3K9Q"), "SK-7H3K9Q");
  });

  it("rejects ambiguous or malformed codes", () => {
    assert.equal(normalizeReferralCode("SK-7H3K90"), null);
    assert.equal(normalizeReferralCode("SK-123"), null);
    assert.equal(normalizeReferralCode(""), null);
    assert.equal(normalizeReferralCode(42), null);
  });
});

describe("effectiveMaxUses", () => {
  it("uses the override when set, otherwise the default", () => {
    assert.equal(effectiveMaxUses(null, 10), 10);
    assert.equal(effectiveMaxUses(undefined, 10), 10);
    assert.equal(effectiveMaxUses(20, 10), 20);
    assert.equal(effectiveMaxUses(0, 10), 0);
  });
});

describe("tree placement", () => {
  it("puts seed couriers at depth 0 and children below their referrer", () => {
    assert.deepEqual(placeInTree(null), { depth: 0, path: "/" });
    const a = placeInTree({ id: "A", depth: 0, path: "/" });
    assert.deepEqual(a, { depth: 1, path: "/A/" });
    const b = placeInTree({ id: "B", depth: a.depth, path: a.path });
    assert.deepEqual(b, { depth: 2, path: "/A/B/" });
    assert.deepEqual(uplineIds(b.path), ["A", "B"]);
    assert.deepEqual(uplineIds("/"), []);
  });
});

describe("national id", () => {
  it("accepts a well-formed 14 digit id (also Arabic digits)", () => {
    assert.equal(normalizeNationalId("29801011234567"), "29801011234567");
    assert.equal(normalizeNationalId("٢٩٨٠١٠١١٢٣٤٥٦٧"), "29801011234567");
  });

  it("rejects wrong length, century digit, month, or day", () => {
    assert.equal(normalizeNationalId("2980101123456"), null);
    assert.equal(normalizeNationalId("19801011234567"), null);
    assert.equal(normalizeNationalId("29813011234567"), null);
    assert.equal(normalizeNationalId("29801401234567"), null);
  });

  it("hashes deterministically per pepper and never returns the raw id", () => {
    const a = hashNationalId("29801011234567", "pepper-one");
    assert.equal(a, hashNationalId("29801011234567", "pepper-one"));
    assert.notEqual(a, hashNationalId("29801011234567", "pepper-two"));
    assert.ok(!a.includes("29801011234567"));
    assert.equal(a.length, 64);
  });
});
