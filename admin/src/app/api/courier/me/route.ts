import { CourierReferralCodeKind } from "@prisma/client";
import { NextResponse } from "next/server";

import { requireCourierApiUser } from "@/lib/courier-api";
import { effectiveMaxUses, firstName } from "@/lib/courier-referral";
import { db } from "@/lib/db";
import { getSekkaPolicy } from "@/lib/sekka-policy";

/** The signed-in user's courier status, own referral code, and who they referred. */
export async function GET() {
  const gate = await requireCourierApiUser();
  if ("error" in gate) return gate.error;

  const policy = await getSekkaPolicy();
  const profile = await db.courierProfile.findUnique({
    where: { userId: gate.user.appUserId },
    select: {
      id: true,
      status: true,
      rejectionReason: true,
      phoneVerifiedAt: true,
      depth: true,
      ownedCodes: {
        where: { kind: CourierReferralCodeKind.COURIER },
        select: {
          code: true,
          status: true,
          usedCount: true,
          maxUsesOverride: true,
        },
        take: 1,
      },
      referred: {
        select: { fullName: true, status: true, createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 50,
      },
    },
  });

  if (!profile) {
    return NextResponse.json({
      registered: false,
      signupEnabled: policy.courierSignupEnabled,
      codeRequired: policy.referralRequireCode,
    });
  }

  const own = profile.ownedCodes[0] ?? null;
  return NextResponse.json({
    registered: true,
    signupEnabled: policy.courierSignupEnabled,
    status: profile.status,
    rejectionReason: profile.rejectionReason,
    phoneVerified: Boolean(profile.phoneVerifiedAt),
    depth: profile.depth,
    referralCode: own
      ? {
          code: own.code,
          status: own.status,
          used: own.usedCount,
          max: effectiveMaxUses(
            own.maxUsesOverride,
            policy.referralDefaultMaxUses,
          ),
        }
      : null,
    referred: profile.referred.map((r) => ({
      firstName: firstName(r.fullName),
      status: r.status,
      createdAt: r.createdAt,
    })),
  });
}
