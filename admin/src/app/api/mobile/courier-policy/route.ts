import { connection, NextResponse } from "next/server";

import { courierVehicleOptions } from "@/lib/courier-interest";
import { getSekkaPolicy } from "@/lib/sekka-policy";

/**
 * Public on purpose (the app calls it before sign-in): whether courier signup is
 * open and which vehicle types the admin offers. Both are edited at
 * /dashboard/admin/sekka-policy. Exposes nothing else from the policy.
 */
export async function GET() {
  await connection();
  const policy = await getSekkaPolicy();
  return NextResponse.json(
    {
      courierSignupEnabled: policy.courierSignupEnabled,
      enabledVehicleTypes: policy.enabledVehicleTypes,
      vehicleTypes: courierVehicleOptions(policy.enabledVehicleTypes),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
