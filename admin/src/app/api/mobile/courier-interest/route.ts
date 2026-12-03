import { NextResponse } from "next/server";

import {
  COURIER_INTEREST_COPY,
  submitCourierInterest,
  type CourierInterestInput,
} from "@/lib/courier-interest";
import { prismaCourierInterestStore } from "@/lib/courier-interest-store";
import {
  clientIpFromRequest,
  courierInterestIpLimiter,
  courierInterestPhoneLimiter,
} from "@/lib/rate-limit";
import { getSekkaPolicy } from "@/lib/sekka-policy";

/**
 * Public on purpose (Clerk middleware skips /api/mobile): someone without an
 * account leaves a name and number to hear when courier signup opens.
 * A repeat of the same phone answers the same success as a first submit.
 */
export async function POST(request: Request) {
  try {
    const raw = (await request.json().catch(() => null)) as unknown;
    const payload: CourierInterestInput =
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as CourierInterestInput)
        : {};
    const policy = await getSekkaPolicy();

    const result = await submitCourierInterest(payload, {
      ip: clientIpFromRequest(request),
      store: prismaCourierInterestStore,
      enabledVehicleTypes: policy.enabledVehicleTypes,
      ipLimiter: courierInterestIpLimiter,
      phoneLimiter: courierInterestPhoneLimiter,
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        {
          status: result.status,
          headers: result.retryAfterSeconds
            ? { "Retry-After": String(result.retryAfterSeconds) }
            : undefined,
        },
      );
    }
    return NextResponse.json({
      success: true,
      message: COURIER_INTEREST_COPY.success,
    });
  } catch (error) {
    console.error("[courier-interest] request failed", error);
    return NextResponse.json(
      { error: COURIER_INTEREST_COPY.generic },
      { status: 500 },
    );
  }
}
