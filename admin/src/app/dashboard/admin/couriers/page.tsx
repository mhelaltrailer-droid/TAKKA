import { CourierStatus } from "@prisma/client";
import Link from "next/link";

import { requireRole } from "@/lib/auth";
import { COURIER_STATUS_LABELS, VEHICLE_LABELS } from "@/lib/courier-review";
import { db } from "@/lib/db";

import { CouriersShell } from "./ui";

export default async function AdminCouriersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; error?: string }>;
}) {
  await requireRole(["admin"]);
  const { status, error } = await searchParams;
  const filter =
    status && status in CourierStatus ? (status as CourierStatus) : undefined;

  const [couriers, counts] = await Promise.all([
    db.courierProfile.findMany({
      where: filter ? { status: filter } : undefined,
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        fullName: true,
        phoneNumber: true,
        vehicleType: true,
        status: true,
        flaggedReason: true,
        phoneVerifiedAt: true,
        depth: true,
        seedLabel: true,
        createdAt: true,
        referrer: { select: { fullName: true } },
      },
    }),
    db.courierProfile.groupBy({ by: ["status"], _count: true }),
  ]);
  const countFor = (s: CourierStatus) =>
    counts.find((c) => c.status === s)?._count ?? 0;

  return (
    <CouriersShell
      title="المناديب"
      subtitle="كل طلب جديد بيبدأ «قيد المراجعة». اتصل بالمندوب، راجع بياناته في مقابلة سريعة، وبعدها اقبله أو ارفضه. الموبايل بيتأكد يدوي، مفيش SMS."
      error={error}
    >
      <div className="flex flex-wrap gap-2">
        <Link
          href="/dashboard/admin/couriers"
          className="rounded-full border border-zinc-300 px-4 py-2 text-sm"
        >
          الكل
        </Link>
        {(Object.keys(COURIER_STATUS_LABELS) as CourierStatus[]).map((s) => (
          <Link
            key={s}
            href={`/dashboard/admin/couriers?status=${s}`}
            className={`rounded-full border px-4 py-2 text-sm ${filter === s ? "border-zinc-900 font-semibold" : "border-zinc-300"}`}
          >
            {COURIER_STATUS_LABELS[s]} ({countFor(s)})
          </Link>
        ))}
      </div>

      <section className="overflow-x-auto rounded-3xl border border-zinc-200 bg-white shadow-sm">
        <table className="w-full min-w-[720px] text-right text-sm">
          <thead className="bg-zinc-50 text-zinc-600">
            <tr>
              <th className="p-3">الاسم</th>
              <th className="p-3">الموبايل</th>
              <th className="p-3">المركبة</th>
              <th className="p-3">الحالة</th>
              <th className="p-3">جه من طرف</th>
              <th className="p-3">العمق</th>
              <th className="p-3">اتصلنا بيه؟</th>
              <th className="p-3">تنبيه</th>
            </tr>
          </thead>
          <tbody>
            {couriers.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-6 text-center text-zinc-500">
                  لسه مفيش مناديب.
                </td>
              </tr>
            ) : null}
            {couriers.map((c) => (
              <tr key={c.id} className="border-t border-zinc-100">
                <td className="p-3 font-medium">
                  <Link
                    href={`/dashboard/admin/couriers/${c.id}`}
                    className="underline"
                  >
                    {c.fullName}
                  </Link>
                </td>
                <td className="p-3" dir="ltr">
                  {c.phoneNumber}
                </td>
                <td className="p-3">
                  {VEHICLE_LABELS[c.vehicleType] ?? c.vehicleType}
                </td>
                <td className="p-3">{COURIER_STATUS_LABELS[c.status]}</td>
                <td className="p-3">
                  {c.referrer?.fullName ?? `بذرة: ${c.seedLabel ?? "—"}`}
                </td>
                <td className="p-3">{c.depth}</td>
                <td className="p-3">{c.phoneVerifiedAt ? "✅" : "—"}</td>
                <td className="p-3 text-xs text-red-700">
                  {c.flaggedReason ?? ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </CouriersShell>
  );
}
