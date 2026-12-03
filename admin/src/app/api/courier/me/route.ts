import { CourierReferralCodeKind } from "@prisma/client";
import { NextResponse } from "next/server";

import { requireCourierApiUser } from "@/lib/courier-api";
import {
  REQUIRED_COURIER_DOCUMENT_TYPES,
  courierReadiness,
} from "@/lib/courier-readiness";
import { effectiveMaxUses, firstName } from "@/lib/courier-referral";
import { db } from "@/lib/db";
import { toClientDocumentUrl } from "@/lib/private-media-url";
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
      vehicleType: true,
      phoneVerifiedAt: true,
      depth: true,
      documents: {
        select: {
          documentType: true,
          fileUrl: true,
          verificationStatus: true,
          reviewNotes: true,
        },
      },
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
      vehicleTypes: policy.enabledVehicleTypes,
    });
  }

  const own = profile.ownedCodes[0] ?? null;
  return NextResponse.json({
    registered: true,
    signupEnabled: policy.courierSignupEnabled,
    vehicleTypes: policy.enabledVehicleTypes,
    status: profile.status,
    rejectionReason: profile.rejectionReason,
    vehicleType: profile.vehicleType,
    phoneVerified: Boolean(profile.phoneVerifiedAt),
    depth: profile.depth,
    documents: {
      required: REQUIRED_COURIER_DOCUMENT_TYPES,
      items: profile.documents.map((d) => ({
        type: d.documentType,
        url: toClientDocumentUrl(d.fileUrl),
        status: d.verificationStatus,
        reviewNotes: d.reviewNotes,
      })),
    },
    // Server-side gate for the first order (admin accepted + ID front/back + selfie).
    readiness: courierReadiness({
      status: profile.status,
      documents: profile.documents,
    }),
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
