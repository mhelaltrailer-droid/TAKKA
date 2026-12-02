import { NextResponse } from "next/server";

import { requireCourierApiUser } from "@/lib/courier-api";
import { listCourierJobs } from "@/lib/courier-jobs";

/**
 * Courier job board: own active jobs + open jobs (only for ready couriers while
 * «سِكّة» is on). The app refreshes on the Pusher "sekka-jobs" event and on pull,
 * not by polling.
 */
export async function GET() {
  const gate = await requireCourierApiUser();
  if ("error" in gate) return gate.error;
  const result = await listCourierJobs(gate.user.appUserId);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, code: result.code },
      { status: result.status },
    );
  }
  return NextResponse.json(result.value);
}
