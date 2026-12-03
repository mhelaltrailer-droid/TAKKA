/**
 * What the customer needs to pay the deposit: the kitchen's InstaPay details.
 * Shown only while the order is waiting for (or has just submitted) a deposit,
 * so the kitchen's payment handle is never exposed on unrelated orders.
 * The deposit AMOUNT itself comes from Order.depositAmount (unchanged logic).
 */

const DEPOSIT_STAGES = new Set(["ACCEPTED_AWAITING_DEPOSIT", "DEPOSIT_PROOF_SUBMITTED"]);

export type KitchenPaymentRow = {
  accountName: string | null;
  accountNumberOrHandle: string | null;
  paymentLink: string | null;
  isActive: boolean;
} | null;

export type CustomerDepositPayment = {
  accountName: string | null;
  instapayHandle: string | null;
  instapayLink: string | null;
};

export function customerDepositPayment(
  status: string,
  payment: KitchenPaymentRow,
): CustomerDepositPayment | null {
  if (!DEPOSIT_STAGES.has(status) || !payment || !payment.isActive) {
    return null;
  }
  const handle = payment.accountNumberOrHandle?.trim() || null;
  const link = payment.paymentLink?.trim() || null;
  if (!handle && !link) {
    return null;
  }
  return {
    accountName: payment.accountName?.trim() || null,
    instapayHandle: handle,
    instapayLink: link,
  };
}
