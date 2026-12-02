import { CourierStatus } from "@prisma/client";

/** Pure rules for the manual courier review. */

export const BRANCH_FROZEN_FLAG = "الفرع متجمّد من الأدمن (قيد المراجعة).";

export const COURIER_STATUS_LABELS: Record<CourierStatus, string> = {
  PENDING: "قيد المراجعة",
  ACCEPTED: "مقبول",
  REJECTED: "مرفوض",
  SUSPENDED: "موقوف",
};

export const VEHICLE_LABELS: Record<string, string> = {
  motorcycle: "موتوسيكل",
  bicycle: "عجلة",
  walking: "مشي",
  car: "عربية",
};

/** Accepting needs a real phone call: the admin confirms it and writes interview notes. */
export function validateAccept(input: {
  status: CourierStatus;
  phoneVerified: boolean;
  interviewNotes: string | null | undefined;
}): string | null {
  if (input.status !== CourierStatus.PENDING) {
    return "الطلب ده اتراجع قبل كده.";
  }
  if (!input.phoneVerified) {
    return "لازم تتصل بالمندوب وتأكّد رقمه الأول.";
  }
  if ((input.interviewNotes ?? "").trim().length < 5) {
    return "اكتب ملاحظات المقابلة السريعة قبل القبول.";
  }
  return null;
}

export function validateReject(reason: string | null | undefined) {
  return (reason ?? "").trim().length < 3 ? "اكتب سبب الرفض." : null;
}

/** Path prefix that matches every descendant of a courier (not the courier itself). */
export function branchPrefix(courier: { id: string; path: string }): string {
  return `${courier.path}${courier.id}/`;
}
