import { NextResponse } from "next/server";

import {
  asUploadFile,
  isUploadPurpose,
  requireUploadApiUser,
  UploadValidationError,
  uploadImageFile,
} from "@/lib/server-upload";
import { uploadRateLimitResponse } from "@/lib/abuse-http";

export const runtime = "nodejs";

/** Mobile-compatible alias of /api/uploads */
export async function POST(request: Request) {
  try {
    const user = await requireUploadApiUser();

    if (!user) {
      return NextResponse.json(
        { error: "يجب تسجيل الدخول أولًا." },
        { status: 401 },
      );
    }

    const limited = uploadRateLimitResponse(request, user.appUserId);
    if (limited) {
      return limited;
    }

    const formData = await request.formData();
    const purposeRaw = formData.get("purpose")?.toString() ?? "";
    const file = asUploadFile(formData.get("file"));

    if (!isUploadPurpose(purposeRaw)) {
      return NextResponse.json(
        { error: "غرض الرفع غير صالح." },
        { status: 400 },
      );
    }

    if (!file) {
      return NextResponse.json(
        { error: "ملف الصورة مطلوب." },
        { status: 400 },
      );
    }

    const uploaded = await uploadImageFile({
      file,
      purpose: purposeRaw,
      role: user.role,
      ownerId: user.appUserId,
    });

    return NextResponse.json(uploaded);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "تعذر رفع الصورة.";
    const status = error instanceof UploadValidationError ? 400 : 500;

    return NextResponse.json({ error: message }, { status });
  }
}
