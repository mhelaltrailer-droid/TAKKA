import {
  CourierJobStatus,
  CourierStatus,
  NotificationType,
  OrderStatus,
  type Prisma,
} from "@prisma/client";

import {
  COURIER_HELD_JOB_STATUSES,
  JOB_MSG,
  canKitchenRequestCourier,
  checkDeliveryCode,
  courierCanSeeCustomerContact,
  generateDeliveryCode,
  isTerminalOrderStatus,
} from "@/lib/courier-job-rules";
import { courierReadiness } from "@/lib/courier-readiness";
import { db } from "@/lib/db";
import { createNotification } from "@/lib/notifications";
import { triggerOrderEvent, triggerSekkaJobsEvent } from "@/lib/pusher";
import { getSekkaPolicy } from "@/lib/sekka-policy";

/** DB side of the «سِكّة» delivery flow. Rules live in courier-job-rules.ts. */

export type JobResult<T = unknown> =
  | { ok: true; value: T }
  | { ok: false; status: number; code: string; error: string };

function fail(status: number, code: string, error: string): JobResult<never> {
  return { ok: false, status, code, error };
}

/** Best effort: notifications and realtime must never break the main action. */
async function safely(task: () => Promise<unknown>) {
  try {
    await task();
  } catch (error) {
    console.error("[courier-jobs] side effect failed", error);
  }
}

async function notifyOrderParties(input: {
  orderId: string;
  customerId: string;
  kitchenOwnerUserId: string | null;
  orderNumber: string;
  customerBody: string;
  kitchenBody: string | null;
  jobStatus: CourierJobStatus;
}) {
  await safely(() =>
    createNotification({
      userId: input.customerId,
      orderId: input.orderId,
      type: NotificationType.ORDER,
      title: `طلب ${input.orderNumber}`,
      body: input.customerBody,
    }),
  );
  if (input.kitchenOwnerUserId && input.kitchenBody) {
    const kitchenUserId = input.kitchenOwnerUserId;
    const kitchenBody = input.kitchenBody;
    await safely(() =>
      createNotification({
        userId: kitchenUserId,
        orderId: input.orderId,
        type: NotificationType.ORDER,
        title: `طلب ${input.orderNumber}`,
        body: kitchenBody,
      }),
    );
  }
  await safely(() =>
    triggerOrderEvent(input.orderId, "courier:updated", {
      orderId: input.orderId,
      jobStatus: input.jobStatus,
    }),
  );
}

/** Most couriers we push for one new job. The board itself still shows the job to everyone. */
const MAX_COURIERS_TO_PUSH = 100;

/**
 * Pushes «توصيلة جديدة» to couriers who may take it (accepted, required photos
 * approved). Only called while «سِكّة» is on. Best effort, never throws.
 * Shows only the fee: the same information an open job shows on the board.
 */
async function notifyEligibleCouriersOfNewJob(deliveryFee: unknown) {
  await safely(async () => {
    const couriers = await db.courierProfile.findMany({
      where: { status: CourierStatus.ACCEPTED },
      select: {
        userId: true,
        status: true,
        documents: {
          select: { documentType: true, verificationStatus: true },
        },
      },
      take: MAX_COURIERS_TO_PUSH,
    });
    const fee = `${deliveryFee ?? ""}`.trim();
    const body = fee
      ? `فيه توصيلة جديدة متاحة. أجرة التوصيل ${fee} ج. افتح لوحة التوصيلات.`
      : "فيه توصيلة جديدة متاحة. افتح لوحة التوصيلات.";
    await Promise.all(
      couriers
        .filter(
          (courier) =>
            courierReadiness({
              status: courier.status,
              documents: courier.documents,
            }).canReceiveOrders,
        )
        .map((courier) =>
          safely(() =>
            createNotification({
              userId: courier.userId,
              type: NotificationType.SYSTEM,
              title: "توصيلة جديدة",
              body,
              pushKind: "courier_job",
            }),
          ),
        ),
    );
  });
}

/* ----------------------------- Kitchen side ----------------------------- */

/**
 * Kitchen confirms the FULL order amount arrived, then asks for a courier.
 * Re-requesting after a cancelled job reuses the same row with a fresh code.
 */
export async function requestCourierForOrder(input: {
  kitchenOwnerUserId: string;
  orderId: string;
  confirmFullPayment: boolean;
}): Promise<JobResult<{ jobId: string }>> {
  const policy = await getSekkaPolicy();
  const order = await db.order.findFirst({
    where: { id: input.orderId, kitchen: { ownerUserId: input.kitchenOwnerUserId } },
    select: {
      id: true,
      orderNumber: true,
      kitchenId: true,
      customerId: true,
      deliveryType: true,
      status: true,
      deliveryFee: true,
      courierJob: { select: { id: true, status: true } },
    },
  });
  if (!order) return fail(404, "NOT_FOUND", "الطلب غير موجود.");

  const blocked = canKitchenRequestCourier({
    sekkaEnabled: policy.sekkaEnabled,
    deliveryType: order.deliveryType,
    orderStatus: order.status,
    existingJobStatus: order.courierJob?.status ?? null,
    confirmFullPayment: input.confirmFullPayment,
  });
  if (blocked) return fail(400, "NOT_ALLOWED", blocked);

  const now = new Date();
  const fresh = {
    kitchenId: order.kitchenId,
    status: CourierJobStatus.OPEN,
    courierId: null,
    deliveryFee: order.deliveryFee,
    deliveryCode: generateDeliveryCode(),
    wrongCodeAttempts: 0,
    codeLockedUntil: null,
    fullPaymentConfirmedAt: now,
    fullPaymentConfirmedBy: input.kitchenOwnerUserId,
    requestedAt: now,
    acceptedAt: null,
    pickedUpAt: null,
    deliveredAt: null,
    cancelledAt: null,
    cancelReason: null,
    adminOverrideByUserId: null,
    adminOverrideNote: null,
  };

  let jobId: string;
  if (order.courierJob) {
    // Only a CANCELLED job reaches here; the conditional update avoids double requests.
    const updated = await db.courierJob.updateMany({
      where: { id: order.courierJob.id, status: CourierJobStatus.CANCELLED },
      data: fresh,
    });
    if (updated.count === 0) return fail(409, "ALREADY", JOB_MSG.alreadyRequested);
    jobId = order.courierJob.id;
  } else {
    try {
      const created = await db.courierJob.create({
        data: { orderId: order.id, ...fresh },
        select: { id: true },
      });
      jobId = created.id;
    } catch {
      return fail(409, "ALREADY", JOB_MSG.alreadyRequested);
    }
  }

  await safely(() => triggerSekkaJobsEvent("job:new", { jobId }));
  await notifyEligibleCouriersOfNewJob(order.deliveryFee);
  await notifyOrderParties({
    orderId: order.id,
    customerId: order.customerId,
    kitchenOwnerUserId: null,
    orderNumber: order.orderNumber,
    customerBody:
      "المطبخ أكّد إن الحساب كله وصل وطلب مندوب سِكّة. كود الاستلام ظاهر في صفحة الطلب، ادّيه للمندوب لما يسلّمك.",
    kitchenBody: null,
    jobStatus: CourierJobStatus.OPEN,
  });
  return { ok: true, value: { jobId } };
}

/** Kitchen withdraws the request while no courier has taken it yet. */
export async function cancelCourierRequestByKitchen(input: {
  kitchenOwnerUserId: string;
  orderId: string;
}): Promise<JobResult<null>> {
  const job = await db.courierJob.findFirst({
    where: {
      orderId: input.orderId,
      order: { kitchen: { ownerUserId: input.kitchenOwnerUserId } },
    },
    select: { id: true },
  });
  if (!job) return fail(404, "NOT_FOUND", "مفيش طلب مندوب للأوردر ده.");
  const updated = await db.courierJob.updateMany({
    where: { id: job.id, status: CourierJobStatus.OPEN },
    data: {
      status: CourierJobStatus.CANCELLED,
      cancelledAt: new Date(),
      cancelReason: "KITCHEN_WITHDREW",
    },
  });
  if (updated.count === 0) {
    return fail(409, "TAKEN", "مندوب أخد الطلب بالفعل. كلّم الدعم لو محتاج تلغي.");
  }
  await safely(() => triggerSekkaJobsEvent("job:closed", { jobId: job.id }));
  return { ok: true, value: null };
}

/* ----------------------------- Courier side ----------------------------- */

const COURIER_SELECT = {
  id: true,
  status: true,
  fullName: true,
  phoneNumber: true,
  documents: { select: { documentType: true, verificationStatus: true } },
} satisfies Prisma.CourierProfileSelect;

export async function loadCourierForJobs(appUserId: string) {
  return db.courierProfile.findUnique({
    where: { userId: appUserId },
    select: COURIER_SELECT,
  });
}

const JOB_ORDER_SELECT = {
  id: true,
  orderNumber: true,
  status: true,
  customerId: true,
  customerContactPhone: true,
  deliveryLatitude: true,
  deliveryLongitude: true,
  customer: { select: { fullName: true, phoneNumber: true } },
  customerAddress: {
    select: {
      addressLine: true,
      landmark: true,
      latitude: true,
      longitude: true,
      region: { select: { regionName: true } },
    },
  },
  kitchen: {
    select: {
      kitchenName: true,
      phoneNumber: true,
      addressLine: true,
      latitude: true,
      longitude: true,
      ownerUserId: true,
      region: { select: { regionName: true } },
    },
  },
} satisfies Prisma.OrderSelect;

type JobRow = Prisma.CourierJobGetPayload<{
  include: { order: { select: typeof JOB_ORDER_SELECT } };
}>;

/**
 * What a courier sees. Open jobs show only areas and the fee; the customer's
 * phone and exact address appear after accepting and disappear after delivery.
 * The delivery code is never sent to the courier.
 */
export function toCourierJobView(job: JobRow) {
  const contact = courierCanSeeCustomerContact(job.status);
  const order = job.order;
  return {
    id: job.id,
    status: job.status,
    orderNumber: order.orderNumber,
    deliveryFee: job.deliveryFee.toString(),
    requestedAt: job.requestedAt,
    acceptedAt: job.acceptedAt,
    pickedUpAt: job.pickedUpAt,
    deliveredAt: job.deliveredAt,
    codeLockedUntil: job.codeLockedUntil,
    kitchen: {
      name: order.kitchen.kitchenName,
      area: order.kitchen.region?.regionName ?? null,
      address: contact ? order.kitchen.addressLine : null,
      phone: contact ? order.kitchen.phoneNumber : null,
      latitude: contact ? order.kitchen.latitude : null,
      longitude: contact ? order.kitchen.longitude : null,
    },
    dropoff: {
      area: order.customerAddress?.region?.regionName ?? null,
      customerName: contact ? order.customer.fullName : null,
      phone: contact
        ? (order.customerContactPhone ?? order.customer.phoneNumber ?? null)
        : null,
      address: contact ? (order.customerAddress?.addressLine ?? null) : null,
      landmark: contact ? (order.customerAddress?.landmark ?? null) : null,
      latitude: contact
        ? (order.deliveryLatitude ?? order.customerAddress?.latitude ?? null)
        : null,
      longitude: contact
        ? (order.deliveryLongitude ?? order.customerAddress?.longitude ?? null)
        : null,
    },
  };
}

export async function listCourierJobs(appUserId: string) {
  const policy = await getSekkaPolicy();
  const courier = await loadCourierForJobs(appUserId);
  if (!courier) {
    return fail(404, "NOT_A_COURIER", "سجّل كمندوب الأول.");
  }
  const readiness = courierReadiness({
    status: courier.status,
    documents: courier.documents,
  });

  const active = await db.courierJob.findMany({
    where: {
      courierId: courier.id,
      status: { in: [...COURIER_HELD_JOB_STATUSES] },
    },
    include: { order: { select: JOB_ORDER_SELECT } },
    orderBy: { acceptedAt: "asc" },
    take: 10,
  });

  // Open jobs are listed only for couriers allowed to take them (keeps reads low).
  const open =
    policy.sekkaEnabled && readiness.canReceiveOrders
      ? await db.courierJob.findMany({
          where: { status: CourierJobStatus.OPEN },
          include: { order: { select: JOB_ORDER_SELECT } },
          orderBy: { requestedAt: "asc" },
          take: 20,
        })
      : [];

  return {
    ok: true as const,
    value: {
      enabled: policy.sekkaEnabled,
      readiness,
      maxActiveJobs: policy.courierMaxActiveJobs,
      active: active.map(toCourierJobView),
      open: open
        .filter((job) => !isTerminalOrderStatus(job.order.status))
        .map(toCourierJobView),
    },
  };
}

export async function getCourierJob(appUserId: string, jobId: string) {
  const courier = await loadCourierForJobs(appUserId);
  if (!courier) return fail(404, "NOT_A_COURIER", "سجّل كمندوب الأول.");
  const job = await db.courierJob.findUnique({
    where: { id: jobId },
    include: { order: { select: JOB_ORDER_SELECT } },
  });
  if (!job) return fail(404, "NOT_FOUND", "الطلب غير موجود.");
  const mine = job.courierId === courier.id;
  if (!mine && job.status !== CourierJobStatus.OPEN) {
    return fail(404, "NOT_FOUND", "الطلب غير موجود.");
  }
  return { ok: true as const, value: toCourierJobView(job) };
}

/** Server-side gate: approved courier with ID front/back + selfie, and a free slot. */
export async function acceptCourierJob(
  appUserId: string,
  jobId: string,
): Promise<JobResult<null>> {
  const policy = await getSekkaPolicy();
  if (!policy.sekkaEnabled) return fail(403, "DISABLED", JOB_MSG.disabled);
  const courier = await loadCourierForJobs(appUserId);
  if (!courier) return fail(404, "NOT_A_COURIER", "سجّل كمندوب الأول.");
  const readiness = courierReadiness({
    status: courier.status,
    documents: courier.documents,
  });
  if (!readiness.canReceiveOrders || courier.status !== CourierStatus.ACCEPTED) {
    return fail(403, "NOT_READY", readiness.blockedReason ?? JOB_MSG.notReady);
  }

  const held = await db.courierJob.count({
    where: { courierId: courier.id, status: { in: [...COURIER_HELD_JOB_STATUSES] } },
  });
  if (held >= policy.courierMaxActiveJobs) {
    return fail(409, "TOO_MANY", JOB_MSG.tooMany);
  }

  const job = await db.courierJob.findUnique({
    where: { id: jobId },
    select: {
      id: true,
      status: true,
      order: {
        select: {
          id: true,
          orderNumber: true,
          status: true,
          customerId: true,
          kitchen: { select: { ownerUserId: true } },
        },
      },
    },
  });
  if (!job || job.status !== CourierJobStatus.OPEN || isTerminalOrderStatus(job.order.status)) {
    return fail(409, "TAKEN", JOB_MSG.taken);
  }

  // Atomic: only one courier can move OPEN -> ACCEPTED.
  const updated = await db.courierJob.updateMany({
    where: { id: job.id, status: CourierJobStatus.OPEN, courierId: null },
    data: {
      status: CourierJobStatus.ACCEPTED,
      courierId: courier.id,
      acceptedAt: new Date(),
    },
  });
  if (updated.count === 0) return fail(409, "TAKEN", JOB_MSG.taken);

  await safely(() => triggerSekkaJobsEvent("job:closed", { jobId: job.id }));
  await notifyOrderParties({
    orderId: job.order.id,
    customerId: job.order.customerId,
    kitchenOwnerUserId: job.order.kitchen.ownerUserId,
    orderNumber: job.order.orderNumber,
    customerBody: `المندوب ${courier.fullName} قبل طلبك ورايح للمطبخ. تقدر تكلّمه من صفحة الطلب.`,
    kitchenBody: `المندوب ${courier.fullName} جاي يستلم الأوردر.`,
    jobStatus: CourierJobStatus.ACCEPTED,
  });
  return { ok: true, value: null };
}

/** Courier picked the food up at the kitchen: the order goes OUT_FOR_DELIVERY. */
export async function pickUpCourierJob(
  appUserId: string,
  jobId: string,
): Promise<JobResult<null>> {
  const courier = await loadCourierForJobs(appUserId);
  if (!courier) return fail(404, "NOT_A_COURIER", "سجّل كمندوب الأول.");
  const job = await db.courierJob.findFirst({
    where: { id: jobId, courierId: courier.id },
    select: {
      id: true,
      status: true,
      order: {
        select: {
          id: true,
          orderNumber: true,
          status: true,
          customerId: true,
          kitchen: { select: { ownerUserId: true } },
        },
      },
    },
  });
  if (!job) return fail(404, "NOT_FOUND", "الطلب غير موجود.");
  if (job.status !== CourierJobStatus.ACCEPTED || isTerminalOrderStatus(job.order.status)) {
    return fail(409, "BAD_STATE", "مينفعش تستلم الطلب ده دلوقتي.");
  }

  const done = await db.$transaction(async (tx) => {
    const moved = await tx.courierJob.updateMany({
      where: { id: job.id, courierId: courier.id, status: CourierJobStatus.ACCEPTED },
      data: { status: CourierJobStatus.PICKED_UP, pickedUpAt: new Date() },
    });
    if (moved.count === 0) return false;
    await tx.order.updateMany({
      where: { id: job.order.id, status: OrderStatus.PREPARING },
      data: { status: OrderStatus.OUT_FOR_DELIVERY },
    });
    return true;
  });
  if (!done) return fail(409, "BAD_STATE", "مينفعش تستلم الطلب ده دلوقتي.");

  await safely(() =>
    triggerOrderEvent(job.order.id, "status:changed", {
      orderId: job.order.id,
      status: OrderStatus.OUT_FOR_DELIVERY,
    }),
  );
  await notifyOrderParties({
    orderId: job.order.id,
    customerId: job.order.customerId,
    kitchenOwnerUserId: job.order.kitchen.ownerUserId,
    orderNumber: job.order.orderNumber,
    customerBody: "المندوب استلم أكلك وفي الطريق ليك. جهّز كود الاستلام ورسوم التوصيل.",
    kitchenBody: "المندوب استلم الأوردر.",
    jobStatus: CourierJobStatus.PICKED_UP,
  });
  return { ok: true, value: null };
}

async function markDelivered(input: {
  jobId: string;
  orderId: string;
  courierId: string | null;
  fromStatuses: CourierJobStatus[];
  override?: { adminUserId: string; note: string };
}) {
  return db.$transaction(async (tx) => {
    const now = new Date();
    const moved = await tx.courierJob.updateMany({
      where: { id: input.jobId, status: { in: input.fromStatuses } },
      data: {
        status: CourierJobStatus.DELIVERED,
        deliveredAt: now,
        wrongCodeAttempts: 0,
        codeLockedUntil: null,
        ...(input.override
          ? {
              adminOverrideByUserId: input.override.adminUserId,
              adminOverrideNote: input.override.note,
            }
          : {}),
      },
    });
    if (moved.count === 0) return false;
    await tx.order.updateMany({
      where: {
        id: input.orderId,
        status: { in: [OrderStatus.PREPARING, OrderStatus.OUT_FOR_DELIVERY] },
      },
      data: { status: OrderStatus.DELIVERED_BY_KITCHEN_OR_DRIVER, deliveredAt: now },
    });
    if (input.courierId) {
      await tx.courierProfile.update({
        where: { id: input.courierId },
        data: { completedJobs: { increment: 1 } },
      });
    }
    return true;
  });
}

/** The courier types the customer's 4-digit code. Without it the job cannot close. */
export async function deliverCourierJob(
  appUserId: string,
  jobId: string,
  enteredCode: unknown,
): Promise<JobResult<null> | (JobResult<never> & { remaining?: number })> {
  const policy = await getSekkaPolicy();
  const courier = await loadCourierForJobs(appUserId);
  if (!courier) return fail(404, "NOT_A_COURIER", "سجّل كمندوب الأول.");
  const job = await db.courierJob.findFirst({
    where: { id: jobId, courierId: courier.id },
    select: {
      id: true,
      status: true,
      deliveryCode: true,
      wrongCodeAttempts: true,
      codeLockedUntil: true,
      order: {
        select: {
          id: true,
          orderNumber: true,
          customerId: true,
          kitchen: { select: { ownerUserId: true } },
        },
      },
    },
  });
  if (!job) return fail(404, "NOT_FOUND", "الطلب غير موجود.");
  if (job.status !== CourierJobStatus.PICKED_UP) {
    return fail(409, "BAD_STATE", "لازم تستلم الأوردر من المطبخ الأول.");
  }

  const check = checkDeliveryCode({
    stored: job.deliveryCode,
    entered: enteredCode,
    attempts: job.wrongCodeAttempts,
    lockedUntil: job.codeLockedUntil,
    now: new Date(),
    maxAttempts: policy.deliveryCodeMaxAttempts,
    lockMinutes: policy.deliveryCodeLockMinutes,
  });

  if (!check.ok) {
    if (!(job.codeLockedUntil && check.reason === "LOCKED" && check.lockedUntil === job.codeLockedUntil)) {
      await db.courierJob.update({
        where: { id: job.id },
        data: { wrongCodeAttempts: check.attempts, codeLockedUntil: check.lockedUntil },
      });
    }
    return {
      ...fail(
        check.reason === "LOCKED" ? 429 : 400,
        check.reason === "LOCKED" ? "CODE_LOCKED" : "WRONG_CODE",
        check.reason === "LOCKED" ? JOB_MSG.locked : `${JOB_MSG.wrongCode} باقي ${check.remaining} محاولات.`,
      ),
      remaining: check.remaining,
    };
  }

  const done = await markDelivered({
    jobId: job.id,
    orderId: job.order.id,
    courierId: courier.id,
    fromStatuses: [CourierJobStatus.PICKED_UP],
  });
  if (!done) return fail(409, "BAD_STATE", "الطلب اتقفل بالفعل.");

  await safely(() =>
    triggerOrderEvent(job.order.id, "status:changed", {
      orderId: job.order.id,
      status: OrderStatus.DELIVERED_BY_KITCHEN_OR_DRIVER,
    }),
  );
  await notifyOrderParties({
    orderId: job.order.id,
    customerId: job.order.customerId,
    kitchenOwnerUserId: job.order.kitchen.ownerUserId,
    orderNumber: job.order.orderNumber,
    customerBody: "اتسلّم طلبك. بالهنا والشفا! أكّد الاستلام وقيّم الأكل من صفحة الطلب.",
    kitchenBody: "المندوب سلّم الأوردر للعميل.",
    jobStatus: CourierJobStatus.DELIVERED,
  });
  return { ok: true, value: null };
}

/* ------------------------------ Admin side ------------------------------ */

export async function adminUnlockDeliveryCode(jobId: string) {
  await db.courierJob.update({
    where: { id: jobId },
    data: { wrongCodeAttempts: 0, codeLockedUntil: null },
  });
}

/** Dispute: admin closes the job as delivered without the code (note required). */
export async function adminForceDelivered(input: {
  jobId: string;
  adminUserId: string;
  note: string;
}): Promise<JobResult<null>> {
  const job = await db.courierJob.findUnique({
    where: { id: input.jobId },
    select: { id: true, orderId: true, courierId: true },
  });
  if (!job) return fail(404, "NOT_FOUND", "الطلب غير موجود.");
  const done = await markDelivered({
    jobId: job.id,
    orderId: job.orderId,
    courierId: job.courierId,
    fromStatuses: [CourierJobStatus.ACCEPTED, CourierJobStatus.PICKED_UP],
    override: { adminUserId: input.adminUserId, note: input.note },
  });
  if (!done) return fail(409, "BAD_STATE", "الطلب لازم يكون مع مندوب.");
  await safely(() =>
    triggerOrderEvent(job.orderId, "status:changed", {
      orderId: job.orderId,
      status: OrderStatus.DELIVERED_BY_KITCHEN_OR_DRIVER,
    }),
  );
  return { ok: true, value: null };
}

/** Admin cancels the courier job (the order itself is not touched). */
export async function adminCancelJob(input: {
  jobId: string;
  adminUserId: string;
  note: string;
}): Promise<JobResult<null>> {
  // Who holds it now (if anyone) so they hear about the cancellation.
  const holder = await db.courierJob.findUnique({
    where: { id: input.jobId },
    select: { courier: { select: { userId: true } } },
  });
  const updated = await db.courierJob.updateMany({
    where: {
      id: input.jobId,
      status: { in: [CourierJobStatus.OPEN, ...COURIER_HELD_JOB_STATUSES] },
    },
    data: {
      status: CourierJobStatus.CANCELLED,
      cancelledAt: new Date(),
      cancelReason: "ADMIN",
      adminOverrideByUserId: input.adminUserId,
      adminOverrideNote: input.note,
    },
  });
  if (updated.count === 0) return fail(409, "BAD_STATE", "الطلب مش شغّال.");
  await safely(() => triggerSekkaJobsEvent("job:closed", { jobId: input.jobId }));
  const holderUserId = holder?.courier?.userId;
  if (holderUserId) {
    await safely(() =>
      createNotification({
        userId: holderUserId,
        type: NotificationType.SYSTEM,
        title: "اتلغت التوصيلة",
        body: "الإدارة لغت التوصيلة اللي كنت ماسكها. افتح لوحة التوصيلات.",
        pushKind: "courier_job",
      }),
    );
  }
  return { ok: true, value: null };
}

export { toCustomerCourierView } from "@/lib/courier-job-rules";
