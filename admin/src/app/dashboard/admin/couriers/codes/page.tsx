import { CourierReferralCodeKind } from "@prisma/client";
import Link from "next/link";

import { requireRole } from "@/lib/auth";
import { effectiveMaxUses } from "@/lib/courier-referral";
import { db } from "@/lib/db";
import { getSekkaPolicy } from "@/lib/sekka-policy";

import {
  createSeedCodeAction,
  setCodeCap,
  setCodeStatus,
} from "../actions";
import {
  CouriersShell,
  buttonClass,
  ghostButtonClass,
  inputClass,
} from "../ui";

const STATUS_LABELS = {
  ACTIVE: "شغّال",
  FROZEN: "مجمّد",
  REVOKED: "ملغي",
} as const;

export default async function AdminReferralCodesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireRole(["admin"]);
  const { error } = await searchParams;
  const [policy, codes] = await Promise.all([
    getSekkaPolicy(),
    db.courierReferralCode.findMany({
      orderBy: { createdAt: "desc" },
      take: 300,
      select: {
        id: true,
        code: true,
        kind: true,
        status: true,
        usedCount: true,
        maxUsesOverride: true,
        label: true,
        note: true,
        owner: { select: { id: true, fullName: true } },
      },
    }),
  ]);

  return (
    <CouriersShell
      title="أكواد الإحالة"
      subtitle={`الحد الافتراضي لكل كود: ${policy.referralDefaultMaxUses} (من إعدادات سِكّة). تقدر تغيّر حد كود بعينه، والخانة الفاضية بترجّعه للافتراضي.`}
      error={error}
    >
      <form
        action={createSeedCodeAction}
        className="grid gap-3 rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm md:grid-cols-4"
      >
        <h2 className="text-lg font-bold md:col-span-4">كود بذرة جديد</h2>
        <label className="text-sm">
          الاسم / الوصف
          <input
            name="label"
            required
            placeholder="مؤسس 1 — أحمد"
            className={inputClass}
          />
        </label>
        <label className="text-sm">
          الحد الأقصى (اختياري)
          <input
            name="maxUses"
            type="number"
            min={1}
            max={1000}
            className={inputClass}
          />
        </label>
        <label className="text-sm md:col-span-2">
          ملاحظة
          <input name="note" className={inputClass} />
        </label>
        <button type="submit" className={`${buttonClass} md:col-span-4 w-fit`}>
          إنشاء الكود
        </button>
      </form>

      <section className="overflow-x-auto rounded-3xl border border-zinc-200 bg-white shadow-sm">
        <table className="w-full min-w-[820px] text-right text-sm">
          <thead className="bg-zinc-50 text-zinc-600">
            <tr>
              <th className="p-3">الكود</th>
              <th className="p-3">النوع / المالك</th>
              <th className="p-3">الاستخدام</th>
              <th className="p-3">الحالة</th>
              <th className="p-3">تغيير الحد</th>
              <th className="p-3">إجراء</th>
            </tr>
          </thead>
          <tbody>
            {codes.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-zinc-500">
                  مفيش أكواد. اعمل كود بذرة للمندوب الأول.
                </td>
              </tr>
            ) : null}
            {codes.map((c) => {
              const cap = effectiveMaxUses(
                c.maxUsesOverride,
                policy.referralDefaultMaxUses,
              );
              return (
                <tr key={c.id} className="border-t border-zinc-100 align-top">
                  <td className="p-3 font-mono" dir="ltr">
                    {c.code}
                  </td>
                  <td className="p-3">
                    {c.kind === CourierReferralCodeKind.SEED ? (
                      <>بذرة: {c.label ?? "—"}</>
                    ) : c.owner ? (
                      <Link
                        href={`/dashboard/admin/couriers/${c.owner.id}`}
                        className="underline"
                      >
                        {c.owner.fullName}
                      </Link>
                    ) : (
                      "—"
                    )}
                    {c.note ? (
                      <p className="text-xs text-zinc-500">{c.note}</p>
                    ) : null}
                  </td>
                  <td className="p-3">
                    {c.usedCount} / {cap}
                    {c.maxUsesOverride != null ? " (استثناء)" : ""}
                  </td>
                  <td className="p-3">{STATUS_LABELS[c.status]}</td>
                  <td className="p-3">
                    <form action={setCodeCap} className="flex gap-2">
                      <input type="hidden" name="codeId" value={c.id} />
                      <input
                        name="maxUses"
                        type="number"
                        min={0}
                        max={1000}
                        defaultValue={c.maxUsesOverride ?? ""}
                        placeholder="افتراضي"
                        className="w-24 rounded-xl border border-zinc-300 px-2 py-1"
                      />
                      <button type="submit" className={ghostButtonClass}>
                        حفظ
                      </button>
                    </form>
                  </td>
                  <td className="p-3">
                    <form action={setCodeStatus} className="flex gap-2">
                      <input type="hidden" name="codeId" value={c.id} />
                      {c.status !== "ACTIVE" ? (
                        <button
                          name="status"
                          value="ACTIVE"
                          className={ghostButtonClass}
                        >
                          تفعيل
                        </button>
                      ) : null}
                      {c.status === "ACTIVE" ? (
                        <button
                          name="status"
                          value="FROZEN"
                          className={ghostButtonClass}
                        >
                          تجميد
                        </button>
                      ) : null}
                      {c.status !== "REVOKED" ? (
                        <button
                          name="status"
                          value="REVOKED"
                          className={ghostButtonClass}
                        >
                          إلغاء
                        </button>
                      ) : null}
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </CouriersShell>
  );
}
