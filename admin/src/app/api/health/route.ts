import { NextResponse } from "next/server";

export async function GET() {
  // UptimeRobot pings this about every 5 minutes to keep the free Render
  // service awake. This route must stay a DB-free JSON ping so Neon can
  // scale to zero between real traffic. Do not run the kitchen-acceptance
  // sweep here; that lives on order/kitchen reads and /api/cron/kitchen-acceptance.
  return NextResponse.json({
    app: "tekka-admin",
    status: "ok",
    timestamp: new Date().toISOString(),
  });
}
