/**
 * Pure «سِكّة» / verification policy rules. The numbers below only seed the
 * SekkaPolicy row on first read. Runtime decisions must read the saved row
 * (admin dashboard is the source of truth), never these defaults.
 */

import {
  DEFAULT_ENABLED_VEHICLE_TYPES,
  normalizeVehicleTypes,
} from "@/lib/courier-vehicles";

export const SEKKA_POLICY_ID = "default";

export type SekkaPolicyValues = {
  sekkaEnabled: boolean;
  courierSignupEnabled: boolean;
  referralRequireCode: boolean;
  referralDefaultMaxUses: number;
  referralMaxSignupsPerHour: number;
  referralCodeUnlockJobs: number;
  kitchenIdEnforcementEnabled: boolean;
  kitchenIdWarnAfterOrders: number;
  kitchenIdBlockAfterOrders: number;
  deliveryCodeMaxAttempts: number;
  deliveryCodeLockMinutes: number;
  courierMaxActiveJobs: number;
  /** Vehicle types a new courier may choose. Existing couriers keep theirs. Never empty. */
  enabledVehicleTypes: string[];
  foodSafetyPledgeRequired: boolean;
  foodSafetyPledgeVersion: number;
  /** Empty = built-in default wording (see food-safety-pledge.ts). */
  foodSafetyPledgeText: string;
};

/** Seed only. sekkaEnabled and courierSignupEnabled start OFF. */
export const SEKKA_POLICY_DEFAULTS: SekkaPolicyValues = {
  sekkaEnabled: false,
  courierSignupEnabled: false,
  referralRequireCode: true,
  referralDefaultMaxUses: 10,
  referralMaxSignupsPerHour: 5,
  referralCodeUnlockJobs: 0,
  kitchenIdEnforcementEnabled: true,
  kitchenIdWarnAfterOrders: 20,
  kitchenIdBlockAfterOrders: 25,
  deliveryCodeMaxAttempts: 5,
  deliveryCodeLockMinutes: 15,
  courierMaxActiveJobs: 1,
  enabledVehicleTypes: [...DEFAULT_ENABLED_VEHICLE_TYPES],
  foodSafetyPledgeRequired: false,
  foodSafetyPledgeVersion: 1,
  foodSafetyPledgeText: "",
};

export const FOOD_SAFETY_PLEDGE_TEXT_MAX = 2000;

const BOOLEAN_KEYS = [
  "sekkaEnabled",
  "courierSignupEnabled",
  "referralRequireCode",
  "kitchenIdEnforcementEnabled",
  "foodSafetyPledgeRequired",
] as const;

const INT_KEYS: Array<{
  key: keyof SekkaPolicyValues;
  label: string;
  min: number;
  max: number;
}> = [
  { key: "referralDefaultMaxUses", label: "الحد الأقصى لاستخدام الكود", min: 1, max: 1000 },
  { key: "referralMaxSignupsPerHour", label: "تسجيلات الكود في الساعة", min: 1, max: 1000 },
  { key: "referralCodeUnlockJobs", label: "توصيلات تفعيل كود المندوب", min: 0, max: 10000 },
  { key: "kitchenIdWarnAfterOrders", label: "تحذير بطاقة المطبخ بعد (طلبات)", min: 1, max: 100000 },
  { key: "kitchenIdBlockAfterOrders", label: "منع قبول الطلبات بعد (طلبات)", min: 1, max: 100000 },
  { key: "deliveryCodeMaxAttempts", label: "محاولات كود الاستلام الغلط", min: 1, max: 20 },
  { key: "deliveryCodeLockMinutes", label: "مدة قفل كود الاستلام (دقايق)", min: 1, max: 1440 },
  { key: "courierMaxActiveJobs", label: "طلبات المندوب في نفس الوقت", min: 1, max: 5 },
  { key: "foodSafetyPledgeVersion", label: "رقم نسخة تعهد سلامة الغذاء", min: 1, max: 1000 },
];

function readBoolean(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  if (value === "true" || value === "on" || value === "1") return true;
  if (value === "false" || value === "off" || value === "0" || value === "") {
    return false;
  }
  return null;
}

export function parseSekkaPolicyInput(
  raw: Record<string, unknown>,
): { ok: true; value: SekkaPolicyValues } | { ok: false; error: string } {
  const value = { ...SEKKA_POLICY_DEFAULTS } as Record<
    string,
    number | boolean | string | string[]
  >;

  for (const key of BOOLEAN_KEYS) {
    const parsed = readBoolean(raw[key]);
    if (parsed === null) {
      return { ok: false, error: "قيمة تشغيل/إيقاف غير صالحة." };
    }
    value[key] = parsed;
  }

  for (const { key, label, min, max } of INT_KEYS) {
    const text = String(raw[key] ?? "").trim();
    const n = Number(text);
    if (!text || !Number.isInteger(n) || n < min || n > max) {
      return {
        ok: false,
        error: `${label}: لازم رقم صحيح بين ${min} و${max}.`,
      };
    }
    value[key] = n;
  }

  // A missing key keeps the defaults; an explicit empty list is rejected.
  if (raw.enabledVehicleTypes !== undefined) {
    const types = normalizeVehicleTypes(raw.enabledVehicleTypes);
    if (types.length === 0) {
      return { ok: false, error: "لازم تسيب وسيلة توصيل واحدة على الأقل مفعّلة." };
    }
    value.enabledVehicleTypes = types;
  }

  const pledgeText = String(raw.foodSafetyPledgeText ?? "").trim();
  if (pledgeText.length > FOOD_SAFETY_PLEDGE_TEXT_MAX) {
    return {
      ok: false,
      error: `نص التعهد أطول من ${FOOD_SAFETY_PLEDGE_TEXT_MAX} حرف.`,
    };
  }
  value.foodSafetyPledgeText = pledgeText;

  const result = value as unknown as SekkaPolicyValues;
  if (result.kitchenIdBlockAfterOrders <= result.kitchenIdWarnAfterOrders) {
    return {
      ok: false,
      error: "حد المنع لازم يبقى أكبر من حد التحذير.",
    };
  }

  return { ok: true, value: result };
}
