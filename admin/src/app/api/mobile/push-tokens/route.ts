import { NextResponse } from "next/server";

import { getCurrentAppUser } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  parseRegisterBody,
  parseUnregisterBody,
  registerDeviceToken,
  unregisterDeviceToken,
} from "@/lib/push-tokens";

async function requireUser() {
  const user = await getCurrentAppUser();
  if (!user) {
    return {
      user: null,
      response: NextResponse.json(
        {
          error: "UNAUTHENTICATED",
          message: "يجب تسجيل الدخول أولًا.",
        },
        { status: 401 },
      ),
    };
  }
  return { user, response: null };
}

export async function POST(request: Request) {
  try {
    const { user, response } = await requireUser();
    if (!user) {
      return response;
    }

    let json: unknown;
    try {
      json = await request.json();
    } catch {
      return NextResponse.json(
        { error: "INVALID_BODY", message: "البيانات المرسلة غير صالحة." },
        { status: 400 },
      );
    }

    const parsed = parseRegisterBody(json);
    if (!parsed) {
      return NextResponse.json(
        { error: "INVALID_TOKEN", message: "رمز الجهاز غير صالح." },
        { status: 400 },
      );
    }

    await registerDeviceToken(db.devicePushToken, user.appUserId, parsed);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[push-token] register failed", error);
    return NextResponse.json(
      { error: "SERVER_ERROR", message: "تعذر حفظ رمز الجهاز." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { user, response } = await requireUser();
    if (!user) {
      return response;
    }

    let json: unknown;
    try {
      json = await request.json();
    } catch {
      return NextResponse.json(
        { error: "INVALID_BODY", message: "البيانات المرسلة غير صالحة." },
        { status: 400 },
      );
    }

    const parsed = parseUnregisterBody(json);
    if (!parsed) {
      return NextResponse.json(
        { error: "INVALID_TOKEN", message: "رمز الجهاز غير صالح." },
        { status: 400 },
      );
    }

    await unregisterDeviceToken(
      db.devicePushToken,
      user.appUserId,
      parsed.token,
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[push-token] unregister failed", error);
    return NextResponse.json(
      { error: "SERVER_ERROR", message: "تعذر حذف رمز الجهاز." },
      { status: 500 },
    );
  }
}
