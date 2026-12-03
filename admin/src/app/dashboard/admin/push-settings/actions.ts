"use server";

import { revalidatePath } from "next/cache";

import { requireRole } from "@/lib/auth";
import { savePushSettings } from "@/lib/push-settings-store";

function isOn(formData: FormData, key: string) {
  return formData.get(key)?.toString() === "on";
}

export async function updatePushSettings(formData: FormData) {
  await requireRole(["admin"]);

  await savePushSettings({
    pushEnabled: isOn(formData, "pushEnabled"),
    kitchenNewOrderEnabled: isOn(formData, "kitchenNewOrderEnabled"),
    customerUpdatesEnabled: isOn(formData, "customerUpdatesEnabled"),
    courierJobAlertsEnabled: isOn(formData, "courierJobAlertsEnabled"),
  });

  revalidatePath("/dashboard/admin/push-settings");
  return { ok: true as const, error: null };
}
