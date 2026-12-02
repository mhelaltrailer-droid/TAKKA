/**
 * Lite food-safety pledge for kitchens. The text, the version and whether it is
 * mandatory all live in SekkaPolicy (admin editable). The wording below is only
 * the fallback used while the admin has not written their own.
 */

export const DEFAULT_FOOD_SAFETY_PLEDGE_TEXT = [
  "أتعهد إني في مطبخي:",
  "• أحافظ على نظافة المكان والأدوات وإيدي قبل التحضير.",
  "• أحفظ الأكل في درجة الحرارة المناسبة ومعاملش أكل شككت في سلامته.",
  "• أكتب مكونات الأطباق بصدق وأنبّه على المكونات اللي ممكن تسبب حساسية.",
  "• أجهّز الطلب في الميعاد وأعبّيه بشكل نضيف وأمين.",
  "• أبلّغ تكّة فورًا لو حصلت أي مشكلة تخص سلامة الأكل.",
].join("\n");

export type FoodSafetyPledgePolicy = {
  foodSafetyPledgeRequired: boolean;
  foodSafetyPledgeVersion: number;
  foodSafetyPledgeText: string;
};

export type FoodSafetyPledgeKitchen = {
  foodSafetyPledgeAcceptedAt: Date | string | null;
  foodSafetyPledgeVersion: number | null;
};

export type FoodSafetyPledgeState = {
  required: boolean;
  version: number;
  text: string;
  acceptedAt: string | null;
  acceptedVersion: number | null;
  /** Kitchen has not accepted the current version yet. */
  needsAcceptance: boolean;
  /** Orders are blocked until accepted (only when the admin made it mandatory). */
  blocksOrders: boolean;
};

export const FOOD_SAFETY_PLEDGE_REQUIRED_MESSAGE =
  "لازم توافق على تعهد سلامة الغذاء الأول من صفحة المطبخ.";

export function foodSafetyPledgeState(
  policy: FoodSafetyPledgePolicy,
  kitchen: FoodSafetyPledgeKitchen,
): FoodSafetyPledgeState {
  const acceptedVersion = kitchen.foodSafetyPledgeAcceptedAt
    ? (kitchen.foodSafetyPledgeVersion ?? 0)
    : null;
  const needsAcceptance =
    acceptedVersion === null || acceptedVersion < policy.foodSafetyPledgeVersion;
  const acceptedAt = kitchen.foodSafetyPledgeAcceptedAt
    ? new Date(kitchen.foodSafetyPledgeAcceptedAt).toISOString()
    : null;
  return {
    required: policy.foodSafetyPledgeRequired,
    version: policy.foodSafetyPledgeVersion,
    text: policy.foodSafetyPledgeText.trim() || DEFAULT_FOOD_SAFETY_PLEDGE_TEXT,
    acceptedAt,
    acceptedVersion,
    needsAcceptance,
    blocksOrders: policy.foodSafetyPledgeRequired && needsAcceptance,
  };
}
