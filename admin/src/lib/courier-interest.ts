import { COURIER_VEHICLE_LABELS, isCourierVehicleType } from "./courier-vehicles";
import { isValidEgyptianPhone, normalizeEgyptianPhone } from "./phone";
import type { RateLimiter } from "./rate-limit";

/**
 * «سيب رقمك لو عايز تشتغل مندوب»: public interest list used while courier
 * signup is closed. No account needed. The same phone never makes a second row,
 * and a repeat submit looks exactly like a first one (nothing leaks).
 */

export const COURIER_INTEREST_COPY = {
  nameRequired: "اكتب اسمك، حرفين على الأقل.",
  nameTooLong: "الاسم طويل أوي. اكتبه أقصر.",
  phoneInvalid: "رقم الموبايل لازم يكون 11 رقم ويبدأ بـ 01.",
  vehicleInvalid: "اختار نوع المركبة من الموجود.",
  areaTooLong: "اسم الحي طويل أوي.",
  rateLimited: "طلبات كتير في وقت قصير. استنى شوية وجرّب تاني.",
  generic: "مش قادرين نسجّلك دلوقتي. جرّب تاني.",
  success: "تمام! سجّلنا رقمك وهنبلّغك أول ما نفتح تسجيل المناديب 🛵",
} as const;

export type CourierInterestInput = {
  name?: unknown;
  phone?: unknown;
  vehicleType?: unknown;
  area?: unknown;
  /** Honeypot. People leave this empty; bots often fill it. */
  companyWebsite?: unknown;
};

export type CourierInterestStore = {
  /** True when a row with this phone already exists. */
  existsByPhone(phone: string): Promise<boolean>;
  /** Creates the row. Must resolve (not throw) when the unique phone already exists. */
  create(data: {
    name: string;
    phone: string;
    vehicleType: string;
    area: string | null;
  }): Promise<void>;
};

export type CourierInterestResult =
  | { ok: true }
  | { ok: false; status: number; error: string; retryAfterSeconds?: number };

function text(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

export async function submitCourierInterest(
  input: CourierInterestInput,
  deps: {
    ip: string;
    store: CourierInterestStore;
    /** Vehicle ids the admin currently offers (SekkaPolicy.enabledVehicleTypes). */
    enabledVehicleTypes: readonly string[];
    ipLimiter: RateLimiter;
    phoneLimiter: RateLimiter;
    now?: number;
  },
): Promise<CourierInterestResult> {
  const now = deps.now ?? Date.now();
  const ipDecision = deps.ipLimiter.check(deps.ip || "unknown", now);
  if (!ipDecision.allowed) {
    return {
      ok: false,
      status: 429,
      error: COURIER_INTEREST_COPY.rateLimited,
      retryAfterSeconds: ipDecision.retryAfterSeconds,
    };
  }

  // Bots that fill the hidden field get a fake success and nothing is saved.
  if (text(input.companyWebsite)) return { ok: true };

  const name = text(input.name);
  if (name.length < 2) {
    return { ok: false, status: 400, error: COURIER_INTEREST_COPY.nameRequired };
  }
  if (name.length > 80) {
    return { ok: false, status: 400, error: COURIER_INTEREST_COPY.nameTooLong };
  }

  const rawPhone = typeof input.phone === "string" ? input.phone : "";
  const phone = normalizeEgyptianPhone(rawPhone);
  if (!isValidEgyptianPhone(phone)) {
    return { ok: false, status: 400, error: COURIER_INTEREST_COPY.phoneInvalid };
  }

  const vehicleType = text(input.vehicleType);
  if (
    !isCourierVehicleType(vehicleType) ||
    !deps.enabledVehicleTypes.includes(vehicleType)
  ) {
    return {
      ok: false,
      status: 400,
      error: COURIER_INTEREST_COPY.vehicleInvalid,
    };
  }

  const area = text(input.area);
  if (area.length > 80) {
    return { ok: false, status: 400, error: COURIER_INTEREST_COPY.areaTooLong };
  }

  const phoneDecision = deps.phoneLimiter.check(phone, now);
  if (!phoneDecision.allowed) {
    return {
      ok: false,
      status: 429,
      error: COURIER_INTEREST_COPY.rateLimited,
      retryAfterSeconds: phoneDecision.retryAfterSeconds,
    };
  }

  // Duplicate: same success as a first submit, and the existing row stays untouched.
  if (await deps.store.existsByPhone(phone)) return { ok: true };

  await deps.store.create({
    name,
    phone,
    vehicleType,
    area: area || null,
  });
  return { ok: true };
}

export function courierVehicleOptions(enabledVehicleTypes: readonly string[]) {
  return enabledVehicleTypes
    .filter(isCourierVehicleType)
    .map((id) => ({ id, label: COURIER_VEHICLE_LABELS[id] }));
}
