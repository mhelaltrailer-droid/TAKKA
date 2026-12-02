import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  courierReadiness,
  missingRequiredDocuments,
  ownedCourierDocumentLocator,
  parseCourierDocumentType,
} from "./courier-readiness";

const doc = (documentType: string, verificationStatus = "PENDING") =>
  ({ documentType, verificationStatus }) as never;

const FULL = [
  doc("NATIONAL_ID_FRONT"),
  doc("NATIONAL_ID_BACK"),
  doc("SELFIE"),
];

describe("courierReadiness", () => {
  it("needs ACCEPTED plus ID front/back and selfie", () => {
    assert.equal(
      courierReadiness({ status: "ACCEPTED", documents: FULL }).canReceiveOrders,
      true,
    );
    const noSelfie = courierReadiness({
      status: "ACCEPTED",
      documents: FULL.slice(0, 2),
    });
    assert.equal(noSelfie.canReceiveOrders, false);
    assert.deepEqual(noSelfie.missingDocuments, ["SELFIE"]);
    assert.ok(noSelfie.blockedReason);
  });

  it("blocks pending, rejected and suspended couriers even with all documents", () => {
    for (const status of ["PENDING", "REJECTED", "SUSPENDED"] as const) {
      const r = courierReadiness({ status, documents: FULL });
      assert.equal(r.canReceiveOrders, false);
      assert.ok(r.blockedReason);
    }
  });

  it("treats an admin-rejected document as missing", () => {
    const docs = [doc("NATIONAL_ID_FRONT", "REJECTED"), ...FULL.slice(1)];
    assert.deepEqual(missingRequiredDocuments(docs), ["NATIONAL_ID_FRONT"]);
    assert.equal(
      courierReadiness({ status: "ACCEPTED", documents: docs }).canReceiveOrders,
      false,
    );
  });

  it("optional documents are never required", () => {
    assert.deepEqual(missingRequiredDocuments(FULL), []);
  });
});

describe("parseCourierDocumentType", () => {
  it("accepts known types only", () => {
    assert.equal(parseCourierDocumentType("SELFIE"), "SELFIE");
    assert.equal(parseCourierDocumentType("national_id"), null);
    assert.equal(parseCourierDocumentType(5), null);
  });
});

describe("ownedCourierDocumentLocator", () => {
  it("accepts only the user's own private courier keys", () => {
    assert.equal(
      ownedCourierDocumentLocator(
        "https://r2-private.takka.local/courier-documents/user_1/abc12345-1.webp",
        "user_1",
      ),
      "r2-private:courier-documents/user_1/abc12345-1.webp",
    );
    assert.equal(
      ownedCourierDocumentLocator(
        "r2-private:courier-documents/user_2/abc12345-1.webp",
        "user_1",
      ),
      null,
    );
    assert.equal(
      ownedCourierDocumentLocator("r2-private:documents/user_1/a.webp", "user_1"),
      null,
    );
    assert.equal(
      ownedCourierDocumentLocator("https://evil.example/x.jpg", "user_1"),
      null,
    );
    assert.equal(ownedCourierDocumentLocator(undefined, "user_1"), null);
  });

  it("does not let a user id be a prefix of another", () => {
    assert.equal(
      ownedCourierDocumentLocator(
        "r2-private:courier-documents/user_11/abc12345-1.webp",
        "user_1",
      ),
      null,
    );
  });
});
