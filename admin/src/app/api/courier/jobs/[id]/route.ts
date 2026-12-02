import { NextResponse } from "next/server";

import { requireCourierApiUser } from "@/lib/courier-api";
import { getCourierJob } from "@/lib/courier-jobs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const gate = await requireCourierApiUser();
  if ("error" in gate) return gate.error;
  const { id } = await params;
  const result = await getCourierJob(gate.user.appUserId, id);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, code: result.code },
      { status: result.status },
    );
  }
  return NextResponse.json({ job: result.value });
}
