import { NextResponse } from "next/server";

import { requireCourierApiUser } from "@/lib/courier-api";
import { registerCourier } from "@/lib/courier-register";
import { db } from "@/lib/db";
import { createMemoryRateLimiter } from "@/lib/rate-limit";
import { getSekkaPolicy } from "@/lib/sekka-policy";

const perUser = createMemoryRateLimiter({ limit: 5, windowMs: 60 * 60 * 1000 });

export async function POST(request: Request) {
  const gate = await requireCourierApiUser({ requireVerifiedEmail: true });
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
  if (!body) {
    return NextResponse.json(
      { error: "البيانات غير صالحة.", code: "INVALID_BODY" },
      { status: 400 },
    );
  }

  const policy = await getSekkaPolicy();
  const result = await registerCourier(
    db,
    policy,
    process.env.COURIER_ID_HASH_PEPPER,
    {
      userId: gate.user.appUserId,
      fullName: body.fullName,
      phoneNumber: body.phoneNumber,
      nationalId: body.nationalId,
      vehicleType: body.vehicleType,
      installId: body.installId,
      referralCode: body.referralCode,
    },
  );

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, code: result.code },
      { status: result.httpStatus },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      courierId: result.courierId,
      status: result.status,
      message:
        "تم استلام طلبك. هنتصل بيك على رقمك لمراجعة بياناتك قبل القبول.",
    },
    { status: 201 },
  );
}
