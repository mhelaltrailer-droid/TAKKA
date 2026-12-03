import { db } from "@/lib/db";
import {
  SEKKA_POLICY_DEFAULTS,
  SEKKA_POLICY_ID,
  type SekkaPolicyValues,
  parseSekkaPolicyInput,
} from "@/lib/sekka-policy-rules";

const CACHE_MS = 15_000;

let cached: { value: SekkaPolicyValues; expiresAt: number } | null = null;

export function clearSekkaPolicyCache() {
  cached = null;
}

function fromRow(row: SekkaPolicyValues): SekkaPolicyValues {
  return {
    sekkaEnabled: row.sekkaEnabled,
    courierSignupEnabled: row.courierSignupEnabled,
    referralRequireCode: row.referralRequireCode,
    referralDefaultMaxUses: row.referralDefaultMaxUses,
    referralMaxSignupsPerHour: row.referralMaxSignupsPerHour,
    referralCodeUnlockJobs: row.referralCodeUnlockJobs,
    kitchenIdEnforcementEnabled: row.kitchenIdEnforcementEnabled,
    kitchenIdWarnAfterOrders: row.kitchenIdWarnAfterOrders,
    kitchenIdBlockAfterOrders: row.kitchenIdBlockAfterOrders,
    deliveryCodeMaxAttempts: row.deliveryCodeMaxAttempts,
    deliveryCodeLockMinutes: row.deliveryCodeLockMinutes,
    courierMaxActiveJobs: row.courierMaxActiveJobs,
    enabledVehicleTypes: row.enabledVehicleTypes,
    foodSafetyPledgeRequired: row.foodSafetyPledgeRequired,
    foodSafetyPledgeVersion: row.foodSafetyPledgeVersion,
    foodSafetyPledgeText: row.foodSafetyPledgeText,
  };
}

/** Reads the singleton row, seeding it from the defaults on first use. */
export async function getSekkaPolicy(): Promise<SekkaPolicyValues> {
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  let row = await db.sekkaPolicy.findUnique({ where: { id: SEKKA_POLICY_ID } });
  if (!row) {
    try {
      row = await db.sekkaPolicy.create({
        data: { id: SEKKA_POLICY_ID, ...SEKKA_POLICY_DEFAULTS },
      });
    } catch {
      row = await db.sekkaPolicy.findUnique({
        where: { id: SEKKA_POLICY_ID },
      });
    }
  }
  if (!row) {
    throw new Error("Sekka policy is unavailable.");
  }

  const value = fromRow(row);
  cached = { value, expiresAt: Date.now() + CACHE_MS };
  return value;
}

export async function saveSekkaPolicy(
  raw: Record<string, unknown>,
): Promise<
  { ok: true; value: SekkaPolicyValues } | { ok: false; error: string }
> {
  const parsed = parseSekkaPolicyInput(raw);
  if (!parsed.ok) {
    return parsed;
  }

  const row = await db.sekkaPolicy.upsert({
    where: { id: SEKKA_POLICY_ID },
    create: { id: SEKKA_POLICY_ID, ...parsed.value },
    update: parsed.value,
  });
  const value = fromRow(row);
  cached = { value, expiresAt: Date.now() + CACHE_MS };
  return { ok: true, value };
}
