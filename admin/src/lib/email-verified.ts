/**
 * Conservative Clerk email-verification check.
 * Only blocks when Clerk explicitly says the primary email is not verified.
 * Missing or unknown statuses are allowed so a dashboard/API shape change
 * cannot lock signed-in users out.
 */

export const EMAIL_UNVERIFIED_MESSAGE =
  "لازم تتأكد من الإيميل بكود التفعيل قبل ما تكمل الخطوة دي.";

const BLOCKED_STATUSES = new Set(["unverified", "expired", "failed"]);

export type ClerkEmailVerificationInput = {
  primaryEmailAddress?: {
    verification?: { status?: string | null } | null;
  } | null;
} | null;

export function isExplicitlyUnverifiedEmail(
  user: ClerkEmailVerificationInput,
): boolean {
  return isBlockedEmailVerificationStatus(
    user?.primaryEmailAddress?.verification?.status,
  );
}

export function isBlockedEmailVerificationStatus(
  status: string | null | undefined,
): boolean {
  if (!status) {
    return false;
  }
  return BLOCKED_STATUSES.has(status.toLowerCase());
}
