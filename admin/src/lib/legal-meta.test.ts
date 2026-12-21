import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  LEGAL_ORIGIN,
  LEGAL_PATHS,
  LEGAL_SUPPORT_EMAIL,
  LEGAL_SUPPORT_WHATSAPP_URL,
  legalAbsoluteUrl,
} from "./legal-meta";

describe("legal-meta", () => {
  it("exposes Play-ready public paths on the app origin", () => {
    assert.equal(LEGAL_ORIGIN, "https://takka-app.onrender.com");
    assert.equal(legalAbsoluteUrl(LEGAL_PATHS.privacy), `${LEGAL_ORIGIN}/privacy`);
    assert.equal(legalAbsoluteUrl(LEGAL_PATHS.terms), `${LEGAL_ORIGIN}/terms`);
    assert.equal(
      legalAbsoluteUrl(LEGAL_PATHS.deleteAccount),
      `${LEGAL_ORIGIN}/delete-account`,
    );
    assert.equal(legalAbsoluteUrl(LEGAL_PATHS.hub), `${LEGAL_ORIGIN}/legal`);
  });

  it("keeps the official support contacts", () => {
    assert.equal(LEGAL_SUPPORT_EMAIL, "takkaapp.eg@gmail.com");
    assert.equal(LEGAL_SUPPORT_WHATSAPP_URL, "https://wa.me/201515327198");
  });
});
