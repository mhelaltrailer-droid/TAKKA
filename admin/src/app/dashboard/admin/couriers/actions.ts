"use server";

import {
  ApprovalStatus,
  CourierReferralCodeStatus,
  CourierStatus,
} from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireRole } from "@/lib/auth";
import { createSeedCode, ensureCourierCode } from "@/lib/courier-codes";
import { COURIER_VEHICLE_TYPES } from "@/lib/courier-vehicles";
import {
  BRANCH_FROZEN_FLAG,
  branchPrefix,
  validateAccept,
  validateReject,
} from "@/lib/courier-review";
import {
  adminCancelJob,
  adminForceDelivered,
  adminUnlockDeliveryCode,
} from "@/lib/courier-jobs";
import { db } from "@/lib/db";
import { saveSekkaPolicy } from "@/lib/sekka-policy";

function field(formData: FormData, key: string) {
  return formData.get(key)?.toString().trim() ?? "";
}

function back(path: string, error?: string): never {
  redirect(error ? `${path}?error=${encodeURIComponent(error)}` : path);
}

async function logAction(
  adminUserId: string,
  targetType: string,
  targetId: string,
  actionType: string,
  actionNotes?: string,
) {
  await db.adminAction.create({
    data: {
      adminUserId,
      targetType,
      targetId,
      actionType,
      actionNotes: actionNotes?.slice(0, 500) ?? null,
    },
  });
}

function refresh(courierId?: string) {
  revalidatePath("/dashboard/admin/couriers");
  revalidatePath("/dashboard/admin/couriers/codes");
  revalidatePath("/dashboard/admin/couriers/tree");
  if (courierId) revalidatePath(`/dashboard/admin/couriers/${courierId}`);
}

/** Saves the call + interview notes. Phone is verified by this manual call, never by SMS. */
export async function saveInterview(formData: FormData) {
  const admin = await requireRole(["admin"]);
  const courierId = field(formData, "courierId");
  const page = `/dashboard/admin/couriers/${courierId}`;
  const phoneVerified = formData.get("phoneVerified") === "on";
  const interviewNotes = field(formData, "interviewNotes").slice(0, 2000);

  const courier = await db.courierProfile.findUnique({
    where: { id: courierId },
    select: { id: true, phoneVerifiedAt: true },
  });
  if (!courier) back("/dashboard/admin/couriers", "المندوب مش موجود.");

  await db.courierProfile.update({
    where: { id: courierId },
    data: {
      interviewNotes: interviewNotes || null,
      interviewedAt: new Date(),
      phoneVerifiedAt: phoneVerified
        ? (courier.phoneVerifiedAt ?? new Date())
        : null,
      phoneVerifiedByUserId: phoneVerified ? admin.appUserId : null,
    },
  });
  await logAction(admin.appUserId, "courier", courierId, "COURIER_INTERVIEW_SAVED");
  refresh(courierId);
  back(page);
}

export async function acceptCourier(formData: FormData) {
  const admin = await requireRole(["admin"]);
  const courierId = field(formData, "courierId");
  const page = `/dashboard/admin/couriers/${courierId}`;

  const courier = await db.courierProfile.findUnique({
    where: { id: courierId },
    select: {
      id: true,
      status: true,
      phoneVerifiedAt: true,
      interviewNotes: true,
    },
  });
  if (!courier) back("/dashboard/admin/couriers", "المندوب مش موجود.");

  const problem = validateAccept({
    status: courier.status,
    phoneVerified: Boolean(courier.phoneVerifiedAt),
    interviewNotes: courier.interviewNotes,
  });
  if (problem) back(page, problem);

  await db.courierProfile.update({
    where: { id: courierId },
    data: {
      status: CourierStatus.ACCEPTED,
      reviewedAt: new Date(),
      reviewedByUserId: admin.appUserId,
      rejectionReason: null,
    },
  });
  await ensureCourierCode(db, courierId);
  await logAction(admin.appUserId, "courier", courierId, "COURIER_ACCEPTED");
  refresh(courierId);
  back(page);
}

export async function rejectCourier(formData: FormData) {
  const admin = await requireRole(["admin"]);
  const courierId = field(formData, "courierId");
  const page = `/dashboard/admin/couriers/${courierId}`;
  const reason = field(formData, "reason");
  const releaseSlot = formData.get("releaseSlot") === "on";

  const problem = validateReject(reason);
  if (problem) back(page, problem);

  const courier = await db.courierProfile.findUnique({
    where: { id: courierId },
    select: { id: true, status: true },
  });
  if (!courier) back("/dashboard/admin/couriers", "المندوب مش موجود.");
  if (courier.status === CourierStatus.ACCEPTED) {
    back(page, "المندوب مقبول بالفعل. استخدم الإيقاف بدل الرفض.");
  }

  await db.courierProfile.update({
    where: { id: courierId },
    data: {
      status: CourierStatus.REJECTED,
      rejectionReason: reason.slice(0, 500),
      reviewedAt: new Date(),
      reviewedByUserId: admin.appUserId,
    },
  });
  if (releaseSlot) await releaseSlotFor(courierId);
  await logAction(admin.appUserId, "courier", courierId, "COURIER_REJECTED", reason);
  refresh(courierId);
  back(page);
}

/** Gives the referral slot back to the code once (idempotent). */
async function releaseSlotFor(courierId: string) {
  await db.$transaction(async (tx) => {
    const referral = await tx.courierReferral.findUnique({
      where: { referredCourierId: courierId },
    });
    if (!referral || referral.slotReleasedAt) return;
    await tx.courierReferral.update({
      where: { id: referral.id },
      data: { slotReleasedAt: new Date() },
    });
    await tx.courierReferralCode.updateMany({
      where: { id: referral.codeId, usedCount: { gt: 0 } },
      data: { usedCount: { decrement: 1 } },
    });
  });
}

export async function releaseReferralSlot(formData: FormData) {
  const admin = await requireRole(["admin"]);
  const courierId = field(formData, "courierId");
  await releaseSlotFor(courierId);
  await logAction(admin.appUserId, "courier", courierId, "REFERRAL_SLOT_RELEASED");
  refresh(courierId);
  back(`/dashboard/admin/couriers/${courierId}`);
}

export async function suspendCourier(formData: FormData) {
  const admin = await requireRole(["admin"]);
  const courierId = field(formData, "courierId");
  const page = `/dashboard/admin/couriers/${courierId}`;
  const reason = field(formData, "reason");
  if (reason.length < 3) back(page, "اكتب سبب الإيقاف.");

  await db.courierProfile.update({
    where: { id: courierId },
    data: {
      status: CourierStatus.SUSPENDED,
      suspendedAt: new Date(),
      suspendedReason: reason.slice(0, 500),
    },
  });
  // A suspended courier's own code stops working.
  await db.courierReferralCode.updateMany({
    where: {
      ownerCourierId: courierId,
      status: CourierReferralCodeStatus.ACTIVE,
    },
    data: { status: CourierReferralCodeStatus.FROZEN },
  });
  await logAction(admin.appUserId, "courier", courierId, "COURIER_SUSPENDED", reason);
  refresh(courierId);
  back(page);
}

export async function reactivateCourier(formData: FormData) {
  const admin = await requireRole(["admin"]);
  const courierId = field(formData, "courierId");
  await db.courierProfile.update({
    where: { id: courierId },
    data: {
      status: CourierStatus.ACCEPTED,
      suspendedAt: null,
      suspendedReason: null,
    },
  });
  await db.courierReferralCode.updateMany({
    where: {
      ownerCourierId: courierId,
      status: CourierReferralCodeStatus.FROZEN,
    },
    data: { status: CourierReferralCodeStatus.ACTIVE },
  });
  await logAction(admin.appUserId, "courier", courierId, "COURIER_REACTIVATED");
  refresh(courierId);
  back(`/dashboard/admin/couriers/${courierId}`);
}

/** Freezes the courier's code and every code below them, and flags the members for review. */
export async function freezeBranch(formData: FormData) {
  const admin = await requireRole(["admin"]);
  const courierId = field(formData, "courierId");
  const courier = await db.courierProfile.findUnique({
    where: { id: courierId },
    select: { id: true, path: true },
  });
  if (!courier) back("/dashboard/admin/couriers", "المندوب مش موجود.");

  const descendants = await db.courierProfile.findMany({
    where: { path: { startsWith: branchPrefix(courier) } },
    select: { id: true },
  });
  const ids = [courier.id, ...descendants.map((d) => d.id)];
  await db.courierReferralCode.updateMany({
    where: {
      ownerCourierId: { in: ids },
      status: CourierReferralCodeStatus.ACTIVE,
    },
    data: { status: CourierReferralCodeStatus.FROZEN },
  });
  if (descendants.length > 0) {
    await db.courierProfile.updateMany({
      where: { id: { in: descendants.map((d) => d.id) } },
      data: { flaggedReason: BRANCH_FROZEN_FLAG },
    });
  }
  await logAction(
    admin.appUserId,
    "courier",
    courierId,
    "BRANCH_FROZEN",
    `${descendants.length} مندوب تحته`,
  );
  refresh(courierId);
  back(`/dashboard/admin/couriers/${courierId}`);
}

export async function unfreezeBranch(formData: FormData) {
  const admin = await requireRole(["admin"]);
  const courierId = field(formData, "courierId");
  const courier = await db.courierProfile.findUnique({
    where: { id: courierId },
    select: { id: true, path: true },
  });
  if (!courier) back("/dashboard/admin/couriers", "المندوب مش موجود.");

  const descendants = await db.courierProfile.findMany({
    where: { path: { startsWith: branchPrefix(courier) } },
    select: { id: true },
  });
  const ids = [courier.id, ...descendants.map((d) => d.id)];
  await db.courierReferralCode.updateMany({
    where: {
      ownerCourierId: { in: ids },
      status: CourierReferralCodeStatus.FROZEN,
      owner: { status: CourierStatus.ACCEPTED },
    },
    data: { status: CourierReferralCodeStatus.ACTIVE },
  });
  await db.courierProfile.updateMany({
    where: {
      id: { in: descendants.map((d) => d.id) },
      flaggedReason: BRANCH_FROZEN_FLAG,
    },
    data: { flaggedReason: null },
  });
  await logAction(admin.appUserId, "courier", courierId, "BRANCH_UNFROZEN");
  refresh(courierId);
  back(`/dashboard/admin/couriers/${courierId}`);
}

export async function createSeedCodeAction(formData: FormData) {
  const admin = await requireRole(["admin"]);
  const page = "/dashboard/admin/couriers/codes";
  const label = field(formData, "label");
  if (label.length < 2) back(page, "اكتب اسم/وصف للكود (مثلًا: مؤسس 1).");

  const maxRaw = field(formData, "maxUses");
  let maxUses: number | null = null;
  if (maxRaw) {
    maxUses = Number(maxRaw);
    if (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 1000) {
      back(page, "الحد الأقصى لازم رقم صحيح بين 1 و1000.");
    }
  }

  const code = await createSeedCode(db, {
    label,
    maxUsesOverride: maxUses,
    note: field(formData, "note"),
    adminUserId: admin.appUserId,
  });
  await logAction(admin.appUserId, "referral_code", code.id, "SEED_CODE_CREATED", label);
  refresh();
  back(page);
}

export async function setCodeStatus(formData: FormData) {
  const admin = await requireRole(["admin"]);
  const codeId = field(formData, "codeId");
  const status = field(formData, "status");
  if (!(status in CourierReferralCodeStatus)) {
    back("/dashboard/admin/couriers/codes", "حالة غير صالحة.");
  }
  await db.courierReferralCode.update({
    where: { id: codeId },
    data: { status: status as CourierReferralCodeStatus },
  });
  await logAction(admin.appUserId, "referral_code", codeId, `CODE_${status}`);
  refresh();
  back("/dashboard/admin/couriers/codes");
}

/** Blank = back to the admin default cap. */
export async function setCodeCap(formData: FormData) {
  const admin = await requireRole(["admin"]);
  const codeId = field(formData, "codeId");
  const raw = field(formData, "maxUses");
  const returnTo = field(formData, "returnTo") || "/dashboard/admin/couriers/codes";
  let value: number | null = null;
  if (raw) {
    value = Number(raw);
    if (!Number.isInteger(value) || value < 0 || value > 1000) {
      back(returnTo, "الحد لازم رقم صحيح بين 0 و1000.");
    }
  }
  await db.courierReferralCode.update({
    where: { id: codeId },
    data: { maxUsesOverride: value },
  });
  await logAction(
    admin.appUserId,
    "referral_code",
    codeId,
    "CODE_CAP_CHANGED",
    value == null ? "default" : String(value),
  );
  refresh();
  back(returnTo);
}

export async function updateSekkaPolicy(formData: FormData) {
  await requireRole(["admin"]);
  const get = (key: string) => formData.get(key)?.toString() ?? "";
  const result = await saveSekkaPolicy({
    sekkaEnabled: formData.get("sekkaEnabled") === "on",
    courierSignupEnabled: formData.get("courierSignupEnabled") === "on",
    referralRequireCode: formData.get("referralRequireCode") === "on",
    kitchenIdEnforcementEnabled:
      formData.get("kitchenIdEnforcementEnabled") === "on",
    foodSafetyPledgeRequired: formData.get("foodSafetyPledgeRequired") === "on",
    enabledVehicleTypes: COURIER_VEHICLE_TYPES.filter(
      (type) => formData.get(`vehicle_${type}`) === "on",
    ),
    referralDefaultMaxUses: get("referralDefaultMaxUses"),
    referralMaxSignupsPerHour: get("referralMaxSignupsPerHour"),
    referralCodeUnlockJobs: get("referralCodeUnlockJobs"),
    kitchenIdWarnAfterOrders: get("kitchenIdWarnAfterOrders"),
    kitchenIdBlockAfterOrders: get("kitchenIdBlockAfterOrders"),
    deliveryCodeMaxAttempts: get("deliveryCodeMaxAttempts"),
    deliveryCodeLockMinutes: get("deliveryCodeLockMinutes"),
    courierMaxActiveJobs: get("courierMaxActiveJobs"),
    foodSafetyPledgeVersion: get("foodSafetyPledgeVersion"),
    foodSafetyPledgeText: get("foodSafetyPledgeText"),
  });
  if (!result.ok) return result;
  revalidatePath("/dashboard/admin/sekka-policy");
  return { ok: true as const, error: null };
}

/** Approve or reject one uploaded courier document. A rejected one counts as missing for the gate. */
export async function reviewCourierDocument(formData: FormData) {
  const admin = await requireRole(["admin"]);
  const courierId = field(formData, "courierId");
  const documentId = field(formData, "documentId");
  const decision = field(formData, "decision");
  const notes = field(formData, "notes").slice(0, 500);
  const page = `/dashboard/admin/couriers/${courierId}`;

  if (decision !== "APPROVED" && decision !== "REJECTED") {
    back(page, "قرار غير صالح.");
  }
  if (decision === "REJECTED" && notes.length < 3) {
    back(page, "اكتب سبب رفض الصورة.");
  }

  const document = await db.courierDocument.findFirst({
    where: { id: documentId, courierId },
    select: { id: true },
  });
  if (!document) back(page, "المستند مش موجود.");

  await db.courierDocument.update({
    where: { id: document.id },
    data: {
      verificationStatus:
        decision === "APPROVED" ? ApprovalStatus.APPROVED : ApprovalStatus.REJECTED,
      reviewNotes: decision === "REJECTED" ? notes : null,
    },
  });
  await logAction(
    admin.appUserId,
    "courier_document",
    document.id,
    decision === "APPROVED" ? "COURIER_DOCUMENT_APPROVED" : "COURIER_DOCUMENT_REJECTED",
    notes || undefined,
  );
  refresh(courierId);
  redirect(page);
}

/* «سِكّة» delivery jobs: dispute tools. Every action is logged. */
const JOBS_PAGE = "/dashboard/admin/couriers/jobs";

export async function unlockJobCode(formData: FormData) {
  const admin = await requireRole(["admin"]);
  const jobId = field(formData, "jobId");
  await adminUnlockDeliveryCode(jobId);
  await logAction(admin.appUserId, "courier_job", jobId, "COURIER_JOB_CODE_UNLOCKED");
  revalidatePath(JOBS_PAGE);
  redirect(JOBS_PAGE);
}

export async function forceJobDelivered(formData: FormData) {
  const admin = await requireRole(["admin"]);
  const jobId = field(formData, "jobId");
  const note = field(formData, "note").slice(0, 500);
  if (note.length < 5) back(JOBS_PAGE, "اكتب سبب قفل الطلب من غير كود.");
  const result = await adminForceDelivered({ jobId, adminUserId: admin.appUserId, note });
  if (!result.ok) back(JOBS_PAGE, result.error);
  await logAction(admin.appUserId, "courier_job", jobId, "COURIER_JOB_FORCE_DELIVERED", note);
  revalidatePath(JOBS_PAGE);
  redirect(JOBS_PAGE);
}

export async function cancelJob(formData: FormData) {
  const admin = await requireRole(["admin"]);
  const jobId = field(formData, "jobId");
  const note = field(formData, "note").slice(0, 500);
  if (note.length < 5) back(JOBS_PAGE, "اكتب سبب إلغاء التوصيلة.");
  const result = await adminCancelJob({ jobId, adminUserId: admin.appUserId, note });
  if (!result.ok) back(JOBS_PAGE, result.error);
  await logAction(admin.appUserId, "courier_job", jobId, "COURIER_JOB_CANCELLED", note);
  revalidatePath(JOBS_PAGE);
  redirect(JOBS_PAGE);
}

const INTEREST_PAGE = "/dashboard/admin/couriers/interest";

/** Marks a «عايزين يشتغلوا مناديب» person as called (or not). */
export async function setCourierInterestContacted(formData: FormData) {
  const admin = await requireRole(["admin"]);
  const id = field(formData, "id");
  const contacted = field(formData, "contacted") === "true";
  if (!id) back(INTEREST_PAGE, "الطلب مش موجود.");
  const result = await db.courierInterest.updateMany({
    where: { id },
    data: { contacted },
  });
  if (result.count === 0) back(INTEREST_PAGE, "الطلب مش موجود.");
  await logAction(
    admin.appUserId,
    "courier_interest",
    id,
    contacted ? "COURIER_INTEREST_CONTACTED" : "COURIER_INTEREST_UNCONTACTED",
  );
  revalidatePath(INTEREST_PAGE);
  redirect(INTEREST_PAGE);
}
