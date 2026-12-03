/**
 * Push (FCM) switch seed/parse helpers.
 * Singleton DB row edited at /dashboard/admin/push-settings.
 */

export const PUSH_SETTINGS_ID = "default";

export type PushSettingsValues = {
  pushEnabled: boolean;
  kitchenNewOrderEnabled: boolean;
  customerUpdatesEnabled: boolean;
  /** «سِكّة»: new delivery job available / job cancelled, sent to couriers. */
  courierJobAlertsEnabled: boolean;
};

export const PUSH_SETTINGS_DEFAULTS: PushSettingsValues = {
  pushEnabled: true,
  kitchenNewOrderEnabled: true,
  customerUpdatesEnabled: true,
  courierJobAlertsEnabled: true,
};

function asBool(raw: unknown, fallback: boolean): boolean {
  if (typeof raw === "boolean") {
    return raw;
  }
  if (typeof raw === "string") {
    const v = raw.trim().toLowerCase();
    if (v === "true" || v === "1" || v === "on" || v === "yes") {
      return true;
    }
    if (v === "false" || v === "0" || v === "off" || v === "no") {
      return false;
    }
  }
  return fallback;
}

/** Checkbox semantics: a missing key means "off" (unchecked boxes are not submitted). */
export function parsePushSettingsInput(
  raw: Record<string, unknown>,
): { ok: true; value: PushSettingsValues } {
  return {
    ok: true,
    value: {
      pushEnabled: asBool(raw.pushEnabled, false),
      kitchenNewOrderEnabled: asBool(raw.kitchenNewOrderEnabled, false),
      customerUpdatesEnabled: asBool(raw.customerUpdatesEnabled, false),
      courierJobAlertsEnabled: asBool(raw.courierJobAlertsEnabled, false),
    },
  };
}

/** Whether a push for this audience may go out under the given switches. */
export function isPushAllowed(
  settings: PushSettingsValues,
  audience: "kitchen" | "customer" | "courier",
  kind?: "new_order" | "courier_job" | null,
): boolean {
  if (!settings.pushEnabled) {
    return false;
  }
  if (audience === "kitchen") {
    return kind === "new_order" ? settings.kitchenNewOrderEnabled : true;
  }
  if (audience === "courier") {
    return settings.courierJobAlertsEnabled;
  }
  return settings.customerUpdatesEnabled;
}
