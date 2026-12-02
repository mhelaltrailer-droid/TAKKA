import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  INSTAPAY_LINK_INVALID,
  instapayLinkError,
  parseInstapayLink,
} from "./instapay";

describe("parseInstapayLink", () => {
  it("allows an empty value so a draft or handle-only profile can be saved", () => {
    assert.deepEqual(parseInstapayLink(""), { ok: true, href: "" });
    assert.deepEqual(parseInstapayLink("   "), { ok: true, href: "" });
    assert.deepEqual(parseInstapayLink(null), { ok: true, href: "" });
    assert.equal(instapayLinkError(""), null);
  });

  it("accepts official ipn.eg receive links and normalizes them", () => {
    const accepted = [
      "https://ipn.eg/S/ahmed",
      "https://ipn.eg/S/ahmed/",
      "http://ipn.eg/S/ahmed",
      "https://www.ipn.eg/S/ahmed",
      "https://IPN.EG/s/Ahmed_1",
      "ipn.eg/S/ahmed",
      "  https://ipn.eg/S/kitchen.obour  ",
    ];

    for (const raw of accepted) {
      const parsed = parseInstapayLink(raw);
      assert.equal(parsed.ok, true, raw);
      if (parsed.ok) {
        assert.match(parsed.href, /^https:\/\/ipn\.eg\/S\//);
      }
    }

    const withCase = parseInstapayLink("https://IPN.EG/s/Ahmed_1");
    assert.deepEqual(withCase, { ok: true, href: "https://ipn.eg/S/Ahmed_1" });
  });

  it("rejects links that are not official ipn.eg receive URLs", () => {
    const rejected = [
      "https://instapay.app/S/ahmed",
      "https://example.com/S/ahmed",
      "https://ipn.eg.evil.com/S/ahmed",
      "https://evil.com/ipn.eg/S/ahmed",
      "https://ipn.eg/",
      "https://ipn.eg/S",
      "https://ipn.eg/S/",
      "https://ipn.eg/pay/ahmed",
      "javascript:alert(1)",
      "https://user:pass@ipn.eg/S/ahmed",
    ];

    for (const raw of rejected) {
      const parsed = parseInstapayLink(raw);
      assert.deepEqual(
        parsed,
        { ok: false, error: INSTAPAY_LINK_INVALID },
        raw,
      );
    }
  });
});
