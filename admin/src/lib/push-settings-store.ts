import { db } from "@/lib/db";
import {
  PUSH_SETTINGS_DEFAULTS,
  PUSH_SETTINGS_ID,
  parsePushSettingsInput,
  type PushSettingsValues,
} from "@/lib/push-settings";

const META_CACHE_MS = 15_000;

let cached: { value: PushSettingsValues; expiresAt: number } | null = null;

function fromRow(row: PushSettingsValues): PushSettingsValues {
  return {
    pushEnabled: row.pushEnabled,
    kitchenNewOrderEnabled: row.kitchenNewOrderEnabled,
    customerUpdatesEnabled: row.customerUpdatesEnabled,
    courierJobAlertsEnabled: row.courierJobAlertsEnabled,
  };
}

/** Never throws: on any DB problem push falls back to the defaults (enabled). */
export async function getPushSettings(): Promise<PushSettingsValues> {
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }
  try {
    let row = await db.pushSettings.findUnique({
      where: { id: PUSH_SETTINGS_ID },
    });
    if (!row) {
      try {
        row = await db.pushSettings.create({
          data: { id: PUSH_SETTINGS_ID, ...PUSH_SETTINGS_DEFAULTS },
        });
      } catch {
        row = await db.pushSettings.findUnique({
          where: { id: PUSH_SETTINGS_ID },
        });
      }
    }
    const value = row ? fromRow(row) : { ...PUSH_SETTINGS_DEFAULTS };
    cached = { value, expiresAt: Date.now() + META_CACHE_MS };
    return value;
  } catch (error) {
    console.error("[fcm] push settings unavailable, using defaults", error);
    return { ...PUSH_SETTINGS_DEFAULTS };
  }
}

export async function savePushSettings(
  raw: Record<string, unknown>,
): Promise<{ ok: true; value: PushSettingsValues }> {
  const parsed = parsePushSettingsInput(raw);
  const row = await db.pushSettings.upsert({
    where: { id: PUSH_SETTINGS_ID },
    create: { id: PUSH_SETTINGS_ID, ...parsed.value },
    update: parsed.value,
  });
  const value = fromRow(row);
  cached = { value, expiresAt: Date.now() + META_CACHE_MS };
  return { ok: true, value };
}
