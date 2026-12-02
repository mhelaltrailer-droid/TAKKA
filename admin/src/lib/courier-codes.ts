import {
  CourierReferralCodeKind,
  CourierReferralCodeStatus,
  type PrismaClient,
} from "@prisma/client";

import { generateReferralCode } from "@/lib/courier-referral";

type CodesDb = Pick<PrismaClient, "courierReferralCode">;

const MAX_ATTEMPTS = 8;

async function createWithUniqueCode(
  db: CodesDb,
  data: {
    kind: CourierReferralCodeKind;
    ownerCourierId?: string | null;
    maxUsesOverride?: number | null;
    label?: string | null;
    note?: string | null;
    createdByAdminId?: string | null;
  },
) {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const code = generateReferralCode();
    const taken = await db.courierReferralCode.findUnique({
      where: { code },
      select: { id: true },
    });
    if (taken) continue;
    try {
      return await db.courierReferralCode.create({
        data: { code, status: CourierReferralCodeStatus.ACTIVE, ...data },
      });
    } catch {
      // Lost a race on the unique index. Try another code.
    }
  }
  throw new Error("تعذّر توليد كود فريد، جرّب تاني.");
}

/** Admin-made code for the first couriers (no referrer; they become depth 0). */
export function createSeedCode(
  db: CodesDb,
  params: {
    label: string;
    maxUsesOverride?: number | null;
    note?: string | null;
    adminUserId: string;
  },
) {
  return createWithUniqueCode(db, {
    kind: CourierReferralCodeKind.SEED,
    label: params.label.trim().slice(0, 80),
    maxUsesOverride: params.maxUsesOverride ?? null,
    note: params.note?.trim() || null,
    createdByAdminId: params.adminUserId,
  });
}

/** A courier's own code, issued when an admin accepts them. Idempotent per courier. */
export async function ensureCourierCode(db: CodesDb, courierId: string) {
  const existing = await db.courierReferralCode.findFirst({
    where: {
      ownerCourierId: courierId,
      kind: CourierReferralCodeKind.COURIER,
    },
  });
  if (existing) return existing;
  return createWithUniqueCode(db, {
    kind: CourierReferralCodeKind.COURIER,
    ownerCourierId: courierId,
  });
}
