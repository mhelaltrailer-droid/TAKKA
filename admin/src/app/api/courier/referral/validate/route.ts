import { NextResponse } from "next/server";

import { requireCourierApiUser } from "@/lib/courier-api";
import { lookupReferralCode } from "@/lib/courier-register";
import { db } from "@/lib/db";
import { clientIpFromRequest, createMemoryRateLimiter } from "@/lib/rate-limit";
import { getSekkaPolicy } from "@/lib/sekka-policy";

// Guessing protection: per account and per IP, in process memory.
const perUser = createMemoryRateLimiter({ limit: 10, windowMs: 60 * 60 * 1000 });
const perIp = createMemoryRateLimiter({ limit: 30, windowMs: 60 * 60 * 1000 });

export async function POST(request: Request) {
  const gate = await requireCourierApiUser();
  if ("error" in gate) return gate.error;

  const ipDecision = perIp.check(clientIpFromRequest(request));
  const userDecision = perUser.check(gate.user.appUserId);
  if (!ipDecision.allowed || !userDecision.allowed) {
    return NextResponse.json(
      { error: "محاولات كتير. جرّب بعد شوية.", code: "RATE_LIMITED" },
      { status: 429 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    code?: unknown;
  } | null;
  const policy = await getSekkaPolicy();
  const result = await lookupReferralCode(db, policy, body?.code);

  if (!result.valid) {
    return NextResponse.json(
      { valid: false, error: result.error, code: result.code },
      { status: 200 },
    );
  }
  return NextResponse.json({
    valid: true,
    referrerFirstName: result.referrerFirstName,
  });
}
