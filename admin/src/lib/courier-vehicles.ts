/**
 * Courier vehicle types. Pure (no node imports) so client components and the
 * policy rules can use it. Which types are offered is the admin's choice
 * (SekkaPolicy.enabledVehicleTypes); the four ids and labels are fixed.
 */

export const COURIER_VEHICLE_TYPES = [
  "motorcycle",
  "bicycle",
  "walking",
  "car",
] as const;
export type CourierVehicleType = (typeof COURIER_VEHICLE_TYPES)[number];

/** Arabic labels shown in the admin and the app. Fixed wording; only on/off is admin-editable. */
export const COURIER_VEHICLE_LABELS: Record<CourierVehicleType, string> = {
  motorcycle: "موتوسيكل",
  bicycle: "عجلة",
  walking: "مشي",
  car: "عربية",
};

/** Seed for SekkaPolicy.enabledVehicleTypes. The saved admin value wins at runtime. */
export const DEFAULT_ENABLED_VEHICLE_TYPES: CourierVehicleType[] = [
  "motorcycle",
  "bicycle",
];

/** Keeps only known types, in the canonical order, without duplicates. */
export function normalizeVehicleTypes(value: unknown): CourierVehicleType[] {
  const list = Array.isArray(value) ? value : [];
  return COURIER_VEHICLE_TYPES.filter((type) => list.includes(type));
}

export function isCourierVehicleType(
  value: unknown,
): value is CourierVehicleType {
  return (
    typeof value === "string" &&
    (COURIER_VEHICLE_TYPES as readonly string[]).includes(value)
  );
}

