import { ApprovalStatus, OrderStatus } from "@prisma/client";

import { db } from "@/lib/db";
import { getSekkaPolicy } from "@/lib/sekka-policy";

/**
 * Kitchens may start without a national ID photo. After `warnAfter` completed
 * orders they are warned; after `blockAfter` they cannot accept NEW orders until
 * an ID is uploaded. Orders already accepted keep going. Both numbers and the
 * on/off switch live in SekkaPolicy (admin dashboard).
 *
 * "Has an ID" only checks that a national_id document row exists with a stored
 * file (public URL or private `r2-private:` key) and was not rejected, so it
 * works before and after the private-storage change.
 */

export type KitchenIdGateState = "off" | "ok" | "warn" | "blocked";

export type KitchenIdGate = {
  state: KitchenIdGateState;
  completedOrders: number;
  warnAfterOrders: number;
  blockAfterOrders: number;
  hasId: boolean;
  message: string | null;
};

export function evaluateKitchenIdGate(input: {
  enabled: boolean;
  completedOrders: number;
  hasId: boolean;
  warnAfterOrders: number;
  blockAfterOrders: number;
}): KitchenIdGate {
  const base = {
    completedOrders: input.completedOrders,
    warnAfterOrders: input.warnAfterOrders,
    blockAfterOrders: input.blockAfterOrders,
    hasId: input.hasId,
  };
  if (!input.enabled) return { ...base, state: "off", message: null };
  if (input.hasId) return { ...base, state: "ok", message: null };
  if (input.completedOrders >= input.blockAfterOrders) {
    return {
      ...base,
      state: "blocked",
      message: `خلّصت ${input.completedOrders} طلب. لازم ترفع صورة بطاقتك الأول عشان تقدر تقبل طلبات جديدة. الطلبات الشغّالة بتكمّل عادي.`,
    };
  }
  if (input.completedOrders >= input.warnAfterOrders) {
    return {
      ...base,
      state: "warn",
      message: `ارفع صورة بطاقتك قريب. بعد ${input.blockAfterOrders} طلب مكتمل مش هتقدر تقبل طلبات جديدة من غيرها (خلّصت ${input.completedOrders}).`,
    };
  }
  return { ...base, state: "ok", message: null };
}

export async function getKitchenIdGate(kitchenId: string): Promise<KitchenIdGate> {
  const policy = await getSekkaPolicy();
  if (!policy.kitchenIdEnforcementEnabled) {
    return evaluateKitchenIdGate({
      enabled: false,
      completedOrders: 0,
      hasId: false,
      warnAfterOrders: policy.kitchenIdWarnAfterOrders,
      blockAfterOrders: policy.kitchenIdBlockAfterOrders,
    });
  }

  const [completedOrders, idDocument] = await Promise.all([
    db.order.count({
      where: { kitchenId, status: OrderStatus.COMPLETED },
    }),
    db.kitchenDocument.findFirst({
      where: {
        kitchenId,
        documentType: "national_id",
        fileUrl: { not: "" },
        verificationStatus: { not: ApprovalStatus.REJECTED },
      },
      select: { id: true },
    }),
  ]);

  return evaluateKitchenIdGate({
    enabled: true,
    completedOrders,
    hasId: Boolean(idDocument),
    warnAfterOrders: policy.kitchenIdWarnAfterOrders,
    blockAfterOrders: policy.kitchenIdBlockAfterOrders,
  });
}
