import { randomInt, timingSafeEqual } from "node:crypto";

import { CourierJobStatus, DeliveryType, OrderStatus } from "@prisma/client";

/**
 * Pure rules for «سِكّة» couriers delivering Takka orders.
 * Flow: deposit (existing) -> PREPARING -> kitchen confirms the FULL amount arrived
 * and requests a courier (job OPEN) -> courier accepts -> picks up (order
 * OUT_FOR_DELIVERY) -> enters the customer's 4-digit code (order
 * DELIVERED_BY_KITCHEN_OR_DRIVER). The courier collects only the delivery fee.
 */

export const ACTIVE_JOB_STATUSES: readonly CourierJobStatus[] = [
  CourierJobStatus.OPEN,
  CourierJobStatus.ACCEPTED,
  CourierJobStatus.PICKED_UP,
];

/** Statuses where the job belongs to one courier. */
export const COURIER_HELD_JOB_STATUSES: readonly CourierJobStatus[] = [
  CourierJobStatus.ACCEPTED,
  CourierJobStatus.PICKED_UP,
];

const TERMINAL_ORDER_STATUSES: readonly OrderStatus[] = [
  OrderStatus.COMPLETED,
  OrderStatus.CANCELLED_BEFORE_DEPOSIT,
  OrderStatus.CANCELLED_AFTER_DEPOSIT,
  OrderStatus.REJECTED_BY_KITCHEN,
];

export function isActiveJobStatus(status: CourierJobStatus | null | undefined) {
  return status != null && ACTIVE_JOB_STATUSES.includes(status);
}

export function isTerminalOrderStatus(status: OrderStatus) {
  return TERMINAL_ORDER_STATUSES.includes(status);
}

export function generateDeliveryCode(nextInt: (max: number) => number = randomInt) {
  return String(nextInt(10_000)).padStart(4, "0");
}

export const JOB_MSG = {
  disabled: "خدمة سِكّة مش شغّالة دلوقتي.",
  notDelivery: "الطلب ده استلام من المطبخ، مش توصيل.",
  notPreparing: "تقدر تطلب مندوب بعد ما تبدأ التحضير وقبل خروج الطلب.",
  needFullPayment: "أكّد إن تمن الأوردر كله وصلك الأول.",
  alreadyRequested: "اتطلب مندوب للطلب ده بالفعل.",
  notReady: "لازم حسابك يتقبل وترفع البطاقة والسيلفي قبل أول طلب.",
  tooMany: "عندك طلبات شغّالة كفاية. خلّصها الأول.",
  taken: "الطلب ده اتاخد أو اتلغى.",
  wrongCode: "الكود غلط.",
  locked: "الكود اتقفل مؤقتًا من كتر المحاولات. استنى شوية أو كلّم الدعم.",
  courierHandles: "الطلب ده مع مندوب سِكّة. الحالة بتتغير من عنده.",
} as const;

export function canKitchenRequestCourier(input: {
  sekkaEnabled: boolean;
  deliveryType: DeliveryType;
  orderStatus: OrderStatus;
  existingJobStatus: CourierJobStatus | null;
  confirmFullPayment: boolean;
}): string | null {
  if (!input.sekkaEnabled) return JOB_MSG.disabled;
  if (input.deliveryType !== DeliveryType.DELIVERY) return JOB_MSG.notDelivery;
  if (input.orderStatus !== OrderStatus.PREPARING) return JOB_MSG.notPreparing;
  if (isActiveJobStatus(input.existingJobStatus) ||
    input.existingJobStatus === CourierJobStatus.DELIVERED) {
    return JOB_MSG.alreadyRequested;
  }
  if (!input.confirmFullPayment) return JOB_MSG.needFullPayment;
  return null;
}

/**
 * While a courier job is active the kitchen cannot move the order to
 * "out for delivery" or "delivered" by hand (that would skip the code).
 */
export function kitchenManualStatusBlocked(
  nextStatus: OrderStatus,
  jobStatus: CourierJobStatus | null | undefined,
): string | null {
  if (!isActiveJobStatus(jobStatus) && jobStatus !== CourierJobStatus.DELIVERED) {
    return null;
  }
  return nextStatus === OrderStatus.OUT_FOR_DELIVERY ||
    nextStatus === OrderStatus.DELIVERED_BY_KITCHEN_OR_DRIVER
    ? JOB_MSG.courierHandles
    : null;
}

function normalizeCode(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const ascii = input
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\s/g, "");
  return /^[0-9]{4}$/.test(ascii) ? ascii : null;
}

export type CodeCheck =
  | { ok: true }
  | {
      ok: false;
      reason: "LOCKED" | "WRONG";
      attempts: number;
      lockedUntil: Date | null;
      remaining: number;
    };

/** Wrong tries are counted in the DB row so a restart does not reset them. */
export function checkDeliveryCode(input: {
  stored: string;
  entered: unknown;
  attempts: number;
  lockedUntil: Date | null;
  now: Date;
  maxAttempts: number;
  lockMinutes: number;
}): CodeCheck {
  if (input.lockedUntil && input.lockedUntil > input.now) {
    return {
      ok: false,
      reason: "LOCKED",
      attempts: input.attempts,
      lockedUntil: input.lockedUntil,
      remaining: 0,
    };
  }
  // An expired lock starts a fresh round of tries.
  const attemptsBefore = input.lockedUntil ? 0 : input.attempts;
  const entered = normalizeCode(input.entered);
  const match =
    entered != null &&
    entered.length === input.stored.length &&
    timingSafeEqual(Buffer.from(entered), Buffer.from(input.stored));
  if (match) return { ok: true };

  const attempts = attemptsBefore + 1;
  const lock = attempts >= input.maxAttempts;
  return {
    ok: false,
    reason: lock ? "LOCKED" : "WRONG",
    attempts: lock ? 0 : attempts,
    lockedUntil: lock
      ? new Date(input.now.getTime() + input.lockMinutes * 60_000)
      : null,
    remaining: lock ? 0 : input.maxAttempts - attempts,
  };
}

/**
 * The customer sees the courier's name and phone only while the courier holds
 * the order. The phone disappears once the job or the order is finished.
 */
export function customerCanSeeCourierPhone(input: {
  jobStatus: CourierJobStatus;
  orderStatus: OrderStatus;
}): boolean {
  return (
    COURIER_HELD_JOB_STATUSES.includes(input.jobStatus) &&
    !isTerminalOrderStatus(input.orderStatus)
  );
}

/** The courier sees the customer's phone and exact address only while holding the job. */
export function courierCanSeeCustomerContact(jobStatus: CourierJobStatus) {
  return COURIER_HELD_JOB_STATUSES.includes(jobStatus);
}

export const COURIER_JOB_STATUS_LABELS: Record<CourierJobStatus, string> = {
  OPEN: "مستني مندوب",
  ACCEPTED: "المندوب في الطريق للمطبخ",
  PICKED_UP: "المندوب استلم الأوردر وفي الطريق ليك",
  DELIVERED: "اتسلّم",
  CANCELLED: "اتلغى",
};

/* ----------------------------- Customer side ---------------------------- */

/**
 * Courier block for the customer's order page. The code is shown only to the
 * customer; the courier phone only while the courier holds the order.
 */
export function toCustomerCourierView(
  job: {
    status: CourierJobStatus;
    deliveryCode: string;
    deliveryFee: { toString(): string };
    courier: { fullName: string; phoneNumber: string } | null;
  } | null,
  orderStatus: OrderStatus,
) {
  if (!job || job.status === CourierJobStatus.CANCELLED) return null;
  const showPhone = customerCanSeeCourierPhone({
    jobStatus: job.status,
    orderStatus,
  });
  const showCode =
    job.status !== CourierJobStatus.DELIVERED && !isTerminalOrderStatus(orderStatus);
  return {
    status: job.status,
    deliveryFee: job.deliveryFee.toString(),
    deliveryCode: showCode ? job.deliveryCode : null,
    courierName: job.courier && job.status !== CourierJobStatus.OPEN ? job.courier.fullName : null,
    courierPhone: showPhone && job.courier ? job.courier.phoneNumber : null,
  };
}
