import { NextResponse } from "next/server";

import { issueUserLimiter } from "@/lib/abuse-guards";
import { rateLimitedJson } from "@/lib/abuse-http";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { isKitchenReportType } from "@/lib/order-issues";

const NOTE_MAX = 500;

type ReportPayload = {
  type?: string;
  note?: string;
};

/**
 * «بلّغ تكّة»: the kitchen logs a report about one of its own orders. Same
 * table and the same per-user rate limit as the customer complaint endpoint;
 * kitchen types are excluded from the kitchen's performance numbers. Sends no
 * WhatsApp or email: the app opens WhatsApp itself after this succeeds.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireAuth();
    const limited = issueUserLimiter.check(user.appUserId);
    if (!limited.allowed) {
      return rateLimitedJson(limited);
    }

    const { id } = await params;
    const payload = (await request.json()) as ReportPayload;
    const type = payload.type?.trim() ?? "";

    if (!isKitchenReportType(type)) {
      return NextResponse.json(
        { error: "اختار نوع البلاغ الأول." },
        { status: 400 },
      );
    }

    const kitchen = await db.kitchen.findUnique({
      where: { ownerUserId: user.appUserId },
      select: { id: true },
    });
    if (!kitchen) {
      return NextResponse.json(
        { error: "لا يوجد مطبخ مرتبط بحسابك." },
        { status: 404 },
      );
    }

    const order = await db.order.findFirst({
      where: { id, kitchenId: kitchen.id },
      select: { id: true, customerId: true },
    });
    if (!order) {
      return NextResponse.json({ error: "الطلب غير موجود." }, { status: 404 });
    }

    const note = payload.note?.trim().slice(0, NOTE_MAX) || null;
    const issue = await db.orderIssue.create({
      data: {
        orderId: order.id,
        customerId: order.customerId,
        kitchenId: kitchen.id,
        type,
        note,
      },
      select: { id: true, status: true, createdAt: true },
    });

    return NextResponse.json({ issue }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "تعذر تسجيل البلاغ.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
