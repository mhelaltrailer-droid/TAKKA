import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isExplicitlyUnverifiedEmail } from "./email-verified";

describe("isExplicitlyUnverifiedEmail", () => {
  it("blocks only explicit unverified/expired/failed statuses", () => {
    assert.equal(
      isExplicitlyUnverifiedEmail({
        primaryEmailAddress: { verification: { status: "unverified" } },
      }),
      true,
    );
    assert.equal(
      isExplicitlyUnverifiedEmail({
        primaryEmailAddress: { verification: { status: "expired" } },
      }),
      true,
    );
    assert.equal(
      isExplicitlyUnverifiedEmail({
        primaryEmailAddress: { verification: { status: "failed" } },
      }),
      true,
    );
  });

  it("allows verified addresses and missing Clerk verification data", () => {
    assert.equal(
      isExplicitlyUnverifiedEmail({
        primaryEmailAddress: { verification: { status: "verified" } },
      }),
      false,
    );
    assert.equal(isExplicitlyUnverifiedEmail(null), false);
    assert.equal(isExplicitlyUnverifiedEmail({ primaryEmailAddress: null }), false);
    assert.equal(
      isExplicitlyUnverifiedEmail({
        primaryEmailAddress: { verification: null },
      }),
      false,
    );
  });
});
