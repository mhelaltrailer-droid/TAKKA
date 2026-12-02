import { NextResponse } from "next/server";

import { getCurrentAppUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { presignGet, PRIVATE_GET_EXPIRES_SECONDS } from "@/lib/r2-client";
import { parsePrivateObjectKey } from "@/lib/private-media-url";

export const runtime = "nodejs";

/**
 * Admin-only: resolve a kitchen verification document to a short-lived
 * presigned GET URL (private objects) or the original public URL (legacy).
 */
export async function POST(request: Request) {
  try {
    const user = await getCurrentAppUser();
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "غير مصرح." }, { status: 403 });
    }

    const payload = (await request.json().catch(() => null)) as {
      url?: unknown;
      documentId?: unknown;
    } | null;

    const documentId =
      typeof payload?.documentId === "string" ? payload.documentId.trim() : "";
    const rawUrl = typeof payload?.url === "string" ? payload.url.trim() : "";

    let storedUrl = rawUrl;

    if (documentId) {
      const document = await db.kitchenDocument.findUnique({
        where: { id: documentId },
        select: { fileUrl: true },
      });
      if (!document?.fileUrl) {
        return NextResponse.json({ error: "المستند غير موجود." }, { status: 404 });
      }
      storedUrl = document.fileUrl;
    }

    if (!storedUrl) {
      return NextResponse.json({ error: "رابط المستند غير صالح." }, { status: 400 });
    }

    const key = parsePrivateObjectKey(storedUrl);
    if (!key) {
      // Legacy public or external URL: return as-is. Do not mint a signature.
      return NextResponse.json({
        url: storedUrl,
        expiresIn: null,
        private: false,
      });
    }

    const signed = await presignGet({
      key,
      expiresIn: PRIVATE_GET_EXPIRES_SECONDS,
    });

    return NextResponse.json({
      url: signed.url,
      expiresIn: signed.expiresIn,
      private: true,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "تعذر تجهيز رابط المستند.";
    const status = message.includes("التخزين الخاص") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
