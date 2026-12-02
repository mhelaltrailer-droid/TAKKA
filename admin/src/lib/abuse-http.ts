import { NextResponse } from "next/server";

import {
  ABUSE_COPY,
  checkUploadRateLimit,
  uploadIpLimiter,
  uploadUserLimiter,
} from "@/lib/abuse-guards";
import { clientIpFromRequest } from "@/lib/rate-limit";
import type { RateLimitDecision } from "@/lib/rate-limit";

export function rateLimitedJson(
  decision: Extract<RateLimitDecision, { allowed: false }>,
  message: string = ABUSE_COPY.rateLimited,
) {
  return NextResponse.json(
    { error: message, code: "RATE_LIMITED" },
    {
      status: 429,
      headers: { "Retry-After": String(decision.retryAfterSeconds) },
    },
  );
}

export function uploadRateLimitResponse(request: Request, userId?: string | null) {
  const decision = checkUploadRateLimit({
    ipLimiter: uploadIpLimiter,
    userLimiter: uploadUserLimiter,
    ip: clientIpFromRequest(request),
    userId,
  });
  if (!decision.allowed) {
    return rateLimitedJson(decision);
  }
  return null;
}
