import { ApprovalStatus, CourierStatus } from "@prisma/client";
import { NextResponse } from "next/server";

import { requireCourierApiUser } from "@/lib/courier-api";
import {
  REQUIRED_COURIER_DOCUMENT_TYPES,
  courierReadiness,
  ownedCourierDocumentLocator,
  parseCourierDocumentType,
} from "@/lib/courier-readiness";
import { db } from "@/lib/db";
import { toClientDocumentUrl } from "@/lib/private-media-url";
import { createMemoryRateLimiter } from "@/lib/rate-limit";

const perUser = createMemoryRateLimiter({ limit: 30, windowMs: 60 * 60 * 1000 });

const NOT_REGISTERED = {
  error: "سجّل كمندوب الأول.",
  code: "NOT_A_COURIER",
} as const;

async function summary(courierId: string, status: CourierStatus) {
  const documents = await db.courierDocument.findMany({
    where: { courierId },
    orderBy: { createdAt: "asc" },
    select: {
      documentType: true,
      fileUrl: true,
      verificationStatus: true,
      reviewNotes: true,
    },
  });
  return {
    required: REQUIRED_COURIER_DOCUMENT_TYPES,
    documents: documents.map((d) => ({
      type: d.documentType,
      url: toClientDocumentUrl(d.fileUrl),
      status: d.verificationStatus,
      reviewNotes: d.reviewNotes,
    })),
    readiness: courierReadiness({ status, documents }),
  };
}

/** The courier's own uploaded documents and what is still missing. */
export async function GET() {
  const gate = await requireCourierApiUser();
  if ("error" in gate) return gate.error;

  const profile = await db.courierProfile.findUnique({
    where: { userId: gate.user.appUserId },
    select: { id: true, status: true },
  });
  if (!profile) return NextResponse.json(NOT_REGISTERED, { status: 404 });

  return NextResponse.json(await summary(profile.id, profile.status));
}

/**
 * Attach an already-uploaded private image to the courier's profile.
 * Flow: POST /api/mobile/uploads/presign {purpose:"courierDocument"} -> PUT to R2 ->
 * POST here {documentType, fileUrl}. One row per type; a re-upload replaces it and
 * goes back to PENDING review.
 */
export async function POST(request: Request) {
  const gate = await requireCourierApiUser();
  if ("error" in gate) return gate.error;

  if (!perUser.check(gate.user.appUserId).allowed) {
    return NextResponse.json(
      { error: "محاولات كتير. جرّب بعد شوية.", code: "RATE_LIMITED" },
      { status: 429 },
    );
  }

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const documentType = parseCourierDocumentType(body?.documentType);
  if (!documentType) {
    return NextResponse.json(
      { error: "نوع المستند غير صالح.", code: "INVALID_DOCUMENT_TYPE" },
      { status: 400 },
    );
  }
  const locator = ownedCourierDocumentLocator(
    body?.fileUrl,
    gate.user.appUserId,
  );
  if (!locator) {
    return NextResponse.json(
      { error: "الصورة دي مش مرفوعة صح. ارفعها تاني.", code: "INVALID_FILE" },
      { status: 400 },
    );
  }

  const profile = await db.courierProfile.findUnique({
    where: { userId: gate.user.appUserId },
    select: { id: true, status: true },
  });
  if (!profile) return NextResponse.json(NOT_REGISTERED, { status: 404 });
  if (
    profile.status !== CourierStatus.PENDING &&
    profile.status !== CourierStatus.ACCEPTED
  ) {
    return NextResponse.json(
      { error: "الحساب مش متاح لرفع مستندات.", code: "FORBIDDEN" },
      { status: 403 },
    );
  }

  await db.$transaction(async (tx) => {
    const existing = await tx.courierDocument.findFirst({
      where: { courierId: profile.id, documentType },
      select: { id: true },
    });
    const data = {
      fileUrl: locator,
      verificationStatus: ApprovalStatus.PENDING,
      reviewNotes: null,
    };
    if (existing) {
      await tx.courierDocument.update({ where: { id: existing.id }, data });
    } else {
      await tx.courierDocument.create({
        data: { courierId: profile.id, documentType, ...data },
      });
    }
  });

  return NextResponse.json({
    success: true,
    ...(await summary(profile.id, profile.status)),
  });
}
