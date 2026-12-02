import { NextResponse } from "next/server";

import { requireAuth } from "@/lib/auth";
import {
  cancelCourierRequestByKitchen,
  requestCourierForOrder,
} from "@/lib/courier-jobs";

/**
 * Kitchen asks for a «سِكّة» courier after confirming the FULL order amount
 * reached it. Body: { confirmFullPayment: true }.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireAuth();
    const { id } = await params;
    const body = (await request.json().catch(() => null)) as {
      confirmFullPayment?: unknown;
    } | null;
    const result = await requestCourierForOrder({
      kitchenOwnerUserId: user.appUserId,
      orderId: id,
      confirmFullPayment: body?.confirmFullPayment === true,
    });
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error, code: result.code },
        { status: result.status },
      );
    }
    return NextResponse.json({ success: true, jobId: result.value.jobId });
  } catch {
    return NextResponse.json({ error: "تعذر طلب مندوب." }, { status: 500 });
  }
}

/** Withdraw the request while no courier has accepted it. */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireAuth();
    const { id } = await params;
    const result = await cancelCourierRequestByKitchen({
      kitchenOwnerUserId: user.appUserId,
      orderId: id,
    });
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error, code: result.code },
        { status: result.status },
      );
    }
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "تعذر إلغاء طلب المندوب." }, { status: 500 });
  }
}
