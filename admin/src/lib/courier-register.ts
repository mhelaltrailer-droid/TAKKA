import {
  CourierReferralCodeKind,
  CourierReferralCodeStatus,
  CourierStatus,
  type Prisma,
  type PrismaClient,
} from "@prisma/client";

import {
  effectiveMaxUses,
  firstName,
  hashNationalId,
  isCourierVehicleType,
  normalizeNationalId,
  normalizeReferralCode,
  placeInTree,
  uplineIds,
} from "@/lib/courier-referral";
import { isValidEgyptianPhone, normalizeEgyptianPhone } from "@/lib/phone";
import type { SekkaPolicyValues } from "@/lib/sekka-policy-rules";

/**
 * Courier signup with a mandatory referral code. The slot on the code is taken
 * with a single conditional UPDATE inside the same transaction that creates the
 * profile, so two people racing for the last slot cannot both get it.
 * Phone numbers are NOT verified by SMS: an admin verifies them by phone later.
 */

export type RegisterCourierInput = {
  userId: string;
  fullName: unknown;
  phoneNumber: unknown;
  nationalId: unknown;
  vehicleType: unknown;
  installId?: unknown;
  referralCode?: unknown;
};

export type RegisterCourierResult =
  | { ok: true; courierId: string; status: CourierStatus; flagged: boolean }
  | { ok: false; httpStatus: number; code: string; error: string };

type RegisterDb = Pick<
  PrismaClient,
  "courierProfile" | "courierReferralCode" | "courierReferral" | "$transaction"
>;

function fail(
  httpStatus: number,
  code: string,
  error: string,
): RegisterCourierResult {
  return { ok: false, httpStatus, code, error };
}

class AbortRegistration extends Error {
  constructor(readonly result: RegisterCourierResult) {
    super("abort");
  }
}

const MSG = {
  closed: "تسجيل المناديب مقفول دلوقتي.",
  notReady: "الخدمة مش جاهزة دلوقتي، جرّب بعدين.",
  codeRequired: "لازم كود ترشيح من مندوب عشان تسجّل.",
  codeInvalid: "الكود غلط أو مش شغّال.",
  codeFull: "الكود ده خلّص عدد مرات الاستخدام.",
  duplicate:
    "البيانات دي مسجّلة قبل كده. لو دي غلطة كلّم الدعم.",
  already: "انت مسجّل كمندوب بالفعل.",
  selfReferral: "مينفعش تسجّل بكود من نفس جهازك أو حسابك.",
  velocity: "الكود ده اتجمّد مؤقتًا لحد ما الأدمن يراجعه.",
} as const;

export function readInstallId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return /^[A-Za-z0-9_-]{8,64}$/.test(trimmed) ? trimmed : null;
}

type CodeRow = {
  id: string;
  kind: CourierReferralCodeKind;
  status: CourierReferralCodeStatus;
  usedCount: number;
  maxUsesOverride: number | null;
  owner: {
    id: string;
    fullName: string;
    status: CourierStatus;
    completedJobs: number;
    depth: number;
    path: string;
    seedLabel: string | null;
  } | null;
  label: string | null;
};

/** Returns the Arabic error code when this code cannot be used right now, else null. */
export function codeUnavailableReason(
  code: CodeRow,
  policy: Pick<
    SekkaPolicyValues,
    "referralDefaultMaxUses" | "referralCodeUnlockJobs"
  >,
): "CODE_INVALID" | "CODE_FULL" | null {
  if (code.status !== CourierReferralCodeStatus.ACTIVE) return "CODE_INVALID";
  if (code.kind === CourierReferralCodeKind.COURIER) {
    if (
      !code.owner ||
      code.owner.status !== CourierStatus.ACCEPTED ||
      code.owner.completedJobs < policy.referralCodeUnlockJobs
    ) {
      return "CODE_INVALID";
    }
  }
  const cap = effectiveMaxUses(
    code.maxUsesOverride,
    policy.referralDefaultMaxUses,
  );
  return code.usedCount >= cap ? "CODE_FULL" : null;
}

const CODE_SELECT = {
  id: true,
  kind: true,
  status: true,
  usedCount: true,
  maxUsesOverride: true,
  label: true,
  owner: {
    select: {
      id: true,
      fullName: true,
      status: true,
      completedJobs: true,
      depth: true,
      path: true,
      seedLabel: true,
    },
  },
} as const;

/** Read-only check used by the app before it shows the signup form. */
export async function lookupReferralCode(
  db: Pick<PrismaClient, "courierReferralCode">,
  policy: SekkaPolicyValues,
  rawCode: unknown,
): Promise<
  | { valid: true; referrerFirstName: string | null }
  | { valid: false; code: string; error: string }
> {
  if (!policy.courierSignupEnabled) {
    return { valid: false, code: "SIGNUP_CLOSED", error: MSG.closed };
  }
  const code = normalizeReferralCode(rawCode);
  if (!code) {
    return { valid: false, code: "CODE_INVALID", error: MSG.codeInvalid };
  }
  const row = await db.courierReferralCode.findUnique({
    where: { code },
    select: CODE_SELECT,
  });
  const reason = row ? codeUnavailableReason(row, policy) : "CODE_INVALID";
  if (!row || reason === "CODE_INVALID") {
    return { valid: false, code: "CODE_INVALID", error: MSG.codeInvalid };
  }
  if (reason === "CODE_FULL") {
    return { valid: false, code: "CODE_FULL", error: MSG.codeFull };
  }
  return {
    valid: true,
    referrerFirstName: row.owner ? firstName(row.owner.fullName) : null,
  };
}

export async function registerCourier(
  db: RegisterDb,
  policy: SekkaPolicyValues,
  pepper: string | undefined,
  input: RegisterCourierInput,
  now: Date = new Date(),
): Promise<RegisterCourierResult> {
  if (!policy.courierSignupEnabled) return fail(403, "SIGNUP_CLOSED", MSG.closed);
  if (!pepper || pepper.length < 16) {
    return fail(503, "NOT_CONFIGURED", MSG.notReady);
  }

  const fullName =
    typeof input.fullName === "string" ? input.fullName.trim() : "";
  if (fullName.length < 3 || fullName.length > 80) {
    return fail(400, "INVALID_NAME", "اكتب اسمك الكامل.");
  }
  const phoneRaw =
    typeof input.phoneNumber === "string" ? input.phoneNumber : "";
  if (!isValidEgyptianPhone(phoneRaw)) {
    return fail(400, "INVALID_PHONE", "رقم الموبايل لازم يبدأ بـ 01 ويبقى 11 رقم.");
  }
  const phoneNumber = normalizeEgyptianPhone(phoneRaw);
  const nationalId = normalizeNationalId(input.nationalId);
  if (!nationalId) {
    return fail(400, "INVALID_NATIONAL_ID", "الرقم القومي لازم يبقى 14 رقم صحيح.");
  }
  if (!isCourierVehicleType(input.vehicleType)) {
    return fail(400, "INVALID_VEHICLE", "اختار وسيلة التنقل.");
  }
  if (!policy.enabledVehicleTypes.includes(input.vehicleType)) {
    return fail(400, "VEHICLE_DISABLED", "وسيلة التنقل دي مش متاحة حاليًا. اختار وسيلة تانية.");
  }
  const installId = readInstallId(input.installId);

  let codeValue: string | null = null;
  if (input.referralCode != null && input.referralCode !== "") {
    codeValue = normalizeReferralCode(input.referralCode);
    if (!codeValue) return fail(400, "CODE_INVALID", MSG.codeInvalid);
  } else if (policy.referralRequireCode) {
    return fail(400, "CODE_REQUIRED", MSG.codeRequired);
  }

  const alreadyRegistered = await db.courierProfile.findUnique({
    where: { userId: input.userId },
    select: { id: true },
  });
  if (alreadyRegistered) return fail(409, "ALREADY_REGISTERED", MSG.already);

  const nationalIdHash = hashNationalId(nationalId, pepper);

  // Velocity guard: too many signups on one code in an hour freezes the code.
  if (codeValue) {
    const preview = await db.courierReferralCode.findUnique({
      where: { code: codeValue },
      select: { id: true, status: true },
    });
    if (
      preview &&
      preview.status === CourierReferralCodeStatus.ACTIVE
    ) {
      const recent = await db.courierReferral.count({
        where: {
          codeId: preview.id,
          createdAt: { gte: new Date(now.getTime() - 60 * 60 * 1000) },
        },
      });
      if (recent >= policy.referralMaxSignupsPerHour) {
        await db.courierReferralCode.update({
          where: { id: preview.id },
          data: {
            status: CourierReferralCodeStatus.FROZEN,
            note: "جُمّد تلقائيًا: تسجيلات كتير في ساعة واحدة.",
          },
        });
        return fail(429, "CODE_FROZEN", MSG.velocity);
      }
    }
  }

  try {
    return await db.$transaction(async (tx: Prisma.TransactionClient) => {
      const code = codeValue
        ? await tx.courierReferralCode.findUnique({
            where: { code: codeValue },
            select: CODE_SELECT,
          })
        : null;

      if (codeValue) {
        const reason = code ? codeUnavailableReason(code, policy) : "CODE_INVALID";
        if (!code || reason === "CODE_INVALID") {
          throw new AbortRegistration(fail(400, "CODE_INVALID", MSG.codeInvalid));
        }
        if (reason === "CODE_FULL") {
          throw new AbortRegistration(fail(409, "CODE_FULL", MSG.codeFull));
        }
      }

      const duplicate = await tx.courierProfile.findFirst({
        where: { OR: [{ phoneNumber }, { nationalIdHash }] },
        select: { id: true },
      });
      if (duplicate) {
        throw new AbortRegistration(fail(409, "DUPLICATE", MSG.duplicate));
      }

      const referrer = code?.owner ?? null;
      let flaggedReason: string | null = null;

      if (installId) {
        if (referrer) {
          const ancestorIds = [...uplineIds(referrer.path), referrer.id];
          const sameDeviceAncestor = await tx.courierProfile.findFirst({
            where: { id: { in: ancestorIds }, installId },
            select: { id: true },
          });
          if (sameDeviceAncestor) {
            throw new AbortRegistration(
              fail(403, "SELF_REFERRAL", MSG.selfReferral),
            );
          }
        }
        const sharedCount = await tx.courierProfile.count({
          where: { installId },
        });
        if (sharedCount > 0) {
          flaggedReason = `نفس الجهاز مسجّل مع ${sharedCount} مندوب تاني (راجع قبل القبول).`;
        }
      }

      if (code) {
        const cap = effectiveMaxUses(
          code.maxUsesOverride,
          policy.referralDefaultMaxUses,
        );
        const claimed = await tx.courierReferralCode.updateMany({
          where: {
            id: code.id,
            status: CourierReferralCodeStatus.ACTIVE,
            usedCount: { lt: cap },
          },
          data: { usedCount: { increment: 1 } },
        });
        if (claimed.count !== 1) {
          throw new AbortRegistration(fail(409, "CODE_FULL", MSG.codeFull));
        }
      }

      const placement = placeInTree(referrer);
      const profile = await tx.courierProfile.create({
        data: {
          userId: input.userId,
          status: CourierStatus.PENDING,
          fullName,
          phoneNumber,
          vehicleType: input.vehicleType as string,
          nationalIdHash,
          installId,
          flaggedReason,
          referrerCourierId: referrer?.id ?? null,
          referralCodeUsedId: code?.id ?? null,
          depth: placement.depth,
          path: placement.path,
          seedLabel: referrer
            ? referrer.seedLabel
            : (code?.label ?? null),
        },
        select: { id: true, status: true },
      });

      if (code) {
        await tx.courierReferral.create({
          data: {
            codeId: code.id,
            referrerCourierId: referrer?.id ?? null,
            referredCourierId: profile.id,
            depth: placement.depth,
          },
        });
      }

      return {
        ok: true as const,
        courierId: profile.id,
        status: profile.status,
        flagged: Boolean(flaggedReason),
      };
    });
  } catch (error) {
    if (error instanceof AbortRegistration) return error.result;
    if (
      typeof error === "object" &&
      error !== null &&
      (error as { code?: string }).code === "P2002"
    ) {
      return fail(409, "DUPLICATE", MSG.duplicate);
    }
    throw error;
  }
}
