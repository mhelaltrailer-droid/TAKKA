import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  branchPrefix,
  validateAccept,
  validateReject,
} from "./courier-review";

describe("validateAccept", () => {
  it("needs a confirmed phone call and interview notes", () => {
    assert.ok(
      validateAccept({ status: "PENDING", phoneVerified: false, interviewNotes: "تمام" }),
    );
    assert.ok(
      validateAccept({ status: "PENDING", phoneVerified: true, interviewNotes: " " }),
    );
    assert.equal(
      validateAccept({
        status: "PENDING",
        phoneVerified: true,
        interviewNotes: "اتكلمنا ومعاه موتوسيكل",
      }),
      null,
    );
  });

  it("only accepts pending applications", () => {
    assert.ok(
      validateAccept({
        status: "REJECTED",
        phoneVerified: true,
        interviewNotes: "اتكلمنا ومعاه موتوسيكل",
      }),
    );
  });
});

describe("validateReject / branchPrefix", () => {
  it("requires a reason", () => {
    assert.ok(validateReject(""));
    assert.equal(validateReject("بيانات غير مطابقة"), null);
  });

  it("builds the descendant prefix", () => {
    assert.equal(branchPrefix({ id: "B", path: "/A/" }), "/A/B/");
    assert.equal(branchPrefix({ id: "A", path: "/" }), "/A/");
  });
});
