import { currentUser } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

import { getCurrentAppUser } from "@/lib/auth";

/** Shared auth gate for /api/courier/*. Returns the app user or a ready 4xx response. */
export async function requireCourierApiUser(options?: {
  requireVerifiedEmail?: boolean;
}) {
  const user = await getCurrentAppUser();
  if (!user) {
    return {
      error: NextResponse.json(
        { error: "يجب تسجيل الدخول أولًا.", code: "UNAUTHENTICATED" },
        { status: 401 },
      ),
    } as const;
  }
  if (!user.isActive) {
    return {
      error: NextResponse.json(
        { error: "الحساب موقوف.", code: "FORBIDDEN" },
        { status: 403 },
      ),
    } as const;
  }

  if (options?.requireVerifiedEmail) {
    const clerkUser = await currentUser();
    const verified =
      clerkUser?.primaryEmailAddress?.verification?.status === "verified";
    if (!verified) {
      return {
        error: NextResponse.json(
          {
            error: "لازم تأكّد الإيميل الأول.",
            code: "EMAIL_NOT_VERIFIED",
          },
          { status: 403 },
        ),
      } as const;
    }
  }

  return { user } as const;
}
