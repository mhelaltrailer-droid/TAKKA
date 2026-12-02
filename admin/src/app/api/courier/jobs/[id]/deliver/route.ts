import { NextResponse } from "next/server";

import { requireCourierApiUser } from "@/lib/courier-api";
import { deliverCourierJob } from "@/lib/courier-jobs";
import { createMemoryRateLimiter } from "@/lib/rate-limit";

// Flood guard on top of the per-job wrong-code counter stored in the DB.
const perUser = createMemoryRateLimiter({ limit: 20, windowMs: 10 * 60 * 1000 });

/** Body: { code: "1234" } — the customer's 4-digit delivery code. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const gate = await requireCourierApiUser();
  if ("error" in gate) return gate.error;
  if (!perUser.check(gate.user.appUserId).allowed) {
    return NextResponse.json(
      { error: "محاولات كتير. جرّب بعد شوية.", code: "RATE_LIMITED" },
      { status: 429 },
    );
  }
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { code?: unknown } | null;
  try {
    const result = await deliverCourierJob(gate.user.appUserId, id, body?.code);
    if (!result.ok) {
      return NextResponse.json(
        {
          error: result.error,
          code: result.code,
          remaining: "remaining" in result ? result.remaining : undefined,
        },
        { status: result.status },
      );
    }
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "تعذر تأكيد التسليم." }, { status: 500 });
  }
}
