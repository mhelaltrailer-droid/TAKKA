import { NextResponse } from "next/server";

import { requireCourierApiUser } from "@/lib/courier-api";
import { pickUpCourierJob } from "@/lib/courier-jobs";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const gate = await requireCourierApiUser();
  if ("error" in gate) return gate.error;
  const { id } = await params;
  try {
    const result = await pickUpCourierJob(gate.user.appUserId, id);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error, code: result.code },
        { status: result.status },
      );
    }
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "(حدث خطأ)" }, { status: 500 });
  }
}
