import { createHmac, randomInt } from "node:crypto";

import { toAsciiDigits } from "@/lib/phone";

/** Pure helpers for the courier referral network (no database access). */

export const REFERRAL_CODE_PREFIX = "SK-";
/** No 0/O/1/I so codes survive being read out loud or retyped. */
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_BODY_LENGTH = 6;
const CODE_PATTERN = /^SK-[A-HJ-NP-Z2-9]{6}$/;

export const COURIER_VEHICLE_TYPES = [
  "motorcycle",
  "bicycle",
  "walking",
  "car",
] as const;
export type CourierVehicleType = (typeof COURIER_VEHICLE_TYPES)[number];

export function isCourierVehicleType(
  value: unknown,
): value is CourierVehicleType {
  return (
    typeof value === "string" &&
    (COURIER_VEHICLE_TYPES as readonly string[]).includes(value)
  );
}

/** Upper-case, drops spaces/dashes noise, and restores the SK- prefix. Null when it cannot be a code. */
export function normalizeReferralCode(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const cleaned = toAsciiDigits(input)
    .replace(/[\s\u200e\u200f\u202a-\u202e]/g, "")
    .toUpperCase();
  if (!cleaned) return null;
  const body = cleaned.startsWith("SK-")
    ? cleaned.slice(3)
    : cleaned.startsWith("SK")
      ? cleaned.slice(2).replace(/^-/, "")
      : cleaned;
  const code = `${REFERRAL_CODE_PREFIX}${body}`;
  return CODE_PATTERN.test(code) ? code : null;
}

export function generateReferralCode(
  random: (max: number) => number = (max) => randomInt(max),
): string {
  let body = "";
  for (let i = 0; i < CODE_BODY_LENGTH; i += 1) {
    body += CODE_ALPHABET[random(CODE_ALPHABET.length)];
  }
  return `${REFERRAL_CODE_PREFIX}${body}`;
}

/** Per-code override wins; otherwise the admin default. */
export function effectiveMaxUses(
  maxUsesOverride: number | null | undefined,
  defaultMaxUses: number,
): number {
  return maxUsesOverride != null && maxUsesOverride >= 0
    ? maxUsesOverride
    : defaultMaxUses;
}

export type TreePlacement = { depth: number; path: string };

/** Seed couriers (no referrer) are depth 0 with the root path "/". */
export function placeInTree(
  parent: { id: string; depth: number; path: string } | null,
): TreePlacement {
  if (!parent) return { depth: 0, path: "/" };
  return { depth: parent.depth + 1, path: `${parent.path}${parent.id}/` };
}

/** Ancestor ids from the root down to the direct referrer. */
export function uplineIds(path: string): string[] {
  return path.split("/").filter(Boolean);
}

/** Egyptian national ID: 14 digits, century digit 2 or 3, valid month/day. Null when invalid. */
export function normalizeNationalId(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const digits = toAsciiDigits(input).replace(/[\s\-]/g, "");
  if (!/^[23][0-9]{13}$/.test(digits)) return null;
  const month = Number(digits.slice(3, 5));
  const day = Number(digits.slice(5, 7));
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return digits;
}

/** HMAC-SHA256 so a leaked database does not expose ID numbers. The pepper lives only in env. */
export function hashNationalId(nationalId: string, pepper: string): string {
  return createHmac("sha256", pepper).update(nationalId).digest("hex");
}

export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? "";
}
