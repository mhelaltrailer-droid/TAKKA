import { NextResponse } from "next/server";

import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { foodSafetyPledgeState } from "@/lib/food-safety-pledge";
import { getSekkaPolicy } from "@/lib/sekka-policy";

/** The kitchen accepts the current version of the food-safety pledge. */
export async function POST(request: Request) {
  try {
    const user = await requireAuth();
    const payload = (await request.json().catch(() => ({}))) as {
      version?: number;
    };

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

    const policy = await getSekkaPolicy();
    if (Number(payload.version) !== policy.foodSafetyPledgeVersion) {
      return NextResponse.json(
        { error: "نص التعهد اتحدّث. افتح الصفحة تاني واقرأ النسخة الجديدة." },
        { status: 409 },
      );
    }

    const updated = await db.kitchen.update({
      where: { id: kitchen.id },
      data: {
        foodSafetyPledgeAcceptedAt: new Date(),
        foodSafetyPledgeVersion: policy.foodSafetyPledgeVersion,
      },
      select: {
        foodSafetyPledgeAcceptedAt: true,
        foodSafetyPledgeVersion: true,
      },
    });

    return NextResponse.json({
      foodSafetyPledge: foodSafetyPledgeState(policy, updated),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "تعذر حفظ الموافقة.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
