import Link from "next/link";

import { requireRole } from "@/lib/auth";
import { rawFirebaseServiceAccountJson, readFirebaseServiceAccount } from "@/lib/push-message";
import { getPushSettings } from "@/lib/push-settings-store";

import { PushSettingsForm } from "./push-settings-form";

export default async function AdminPushSettingsPage() {
  await requireRole(["admin"]);
  const settings = await getPushSettings();
  const configured = Boolean(readFirebaseServiceAccount());
  const hasRaw = Boolean(rawFirebaseServiceAccountJson());

  return (
    <main className="min-h-screen bg-[var(--background)] px-6 py-10">
      <div className="mx-auto flex max-w-3xl flex-col gap-8">
        <header className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-medium text-[var(--brand-secondary)]">
            Push notifications
          </p>
          <h1 className="mt-2 text-3xl font-bold">إشعارات الموبايل</h1>
          <p className="mt-3 text-sm leading-7 text-zinc-600">
            تنبيهات Firebase للمطبخ (طلب جديد بصوت عالي) وللعميل (تحديثات الطلب).
            الإشعارات داخل التطبيق شغالة دايمًا حتى لو دي مقفولة.
          </p>
          <p
            className={`mt-3 rounded-xl px-3 py-2 text-sm ${
              configured
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-800"
            }`}
          >
            {configured
              ? "مفتاح Firebase على السيرفر سليم."
              : hasRaw
                ? "مفتاح Firebase موجود على السيرفر لكنه مش صالح (لازم يكون Service Account)."
                : "مفتاح Firebase مش متضاف على السيرفر (TAKKA_FIREBASE_SERVICE_ACCOUNT_JSON). الإشعارات متوقفة لحد ما يتضاف."}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/dashboard/admin"
              className="rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium"
            >
              لوحة الإدارة
            </Link>
          </div>
        </header>
        <PushSettingsForm initial={settings} />
      </div>
    </main>
  );
}
