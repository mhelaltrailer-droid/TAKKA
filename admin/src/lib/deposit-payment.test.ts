import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { customerDepositPayment } from "./deposit-payment";

const row = {
  accountName: " مطبخ ماما ",
  accountNumberOrHandle: "mama@instapay",
  paymentLink: "https://ipn.eg/S/mama/instapay/AB12",
  isActive: true,
};

describe("customerDepositPayment", () => {
  it("shows the payment details only in the deposit stages", () => {
    assert.deepEqual(customerDepositPayment("ACCEPTED_AWAITING_DEPOSIT", row), {
      accountName: "مطبخ ماما",
      instapayHandle: "mama@instapay",
      instapayLink: "https://ipn.eg/S/mama/instapay/AB12",
    });
    assert.notEqual(customerDepositPayment("DEPOSIT_PROOF_SUBMITTED", row), null);
    for (const status of [
      "PENDING_KITCHEN_APPROVAL",
      "REJECTED_BY_KITCHEN",
      "DEPOSIT_CONFIRMED",
      "DELIVERED",
    ]) {
      assert.equal(customerDepositPayment(status, row), null);
    }
  });

  it("returns null when the kitchen has no usable payment method", () => {
    assert.equal(customerDepositPayment("ACCEPTED_AWAITING_DEPOSIT", null), null);
    assert.equal(
      customerDepositPayment("ACCEPTED_AWAITING_DEPOSIT", { ...row, isActive: false }),
      null,
    );
    assert.equal(
      customerDepositPayment("ACCEPTED_AWAITING_DEPOSIT", {
        ...row,
        accountNumberOrHandle: " ",
        paymentLink: null,
      }),
      null,
    );
  });

  it("works with only a link or only a handle", () => {
    const linkOnly = customerDepositPayment("ACCEPTED_AWAITING_DEPOSIT", {
      ...row,
      accountNumberOrHandle: null,
    });
    assert.equal(linkOnly?.instapayHandle, null);
    assert.equal(linkOnly?.instapayLink, row.paymentLink);
  });
});
