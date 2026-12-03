import Link from "next/link";

import { requireRole } from "@/lib/auth";
import { COURIER_VEHICLE_LABELS, isCourierVehicleType } from "@/lib/courier-vehicles";
import { db } from "@/lib/db";

import { setCourierInterestContacted } from "../actions";
import { CouriersShell, buttonClass, ghostButtonClass } from "../ui";

const dateFmt = new Intl.DateTimeFormat("ar-EG", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Africa/Cairo",
});

export default async function AdminCourierInterestPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; filter?: string }>;
}) {
  await requireRole(["admin"]);
  const { error, filter } = await searchParams;
  const onlyNew = filter === "new";

  const [rows, total, waiting] = await Promise.all([
    db.courierInterest.findMany({
      where: onlyNew ? { contacted: false } : undefined,
      orderBy: { createdAt: "desc" },
      take: 500,
      select: {
        id: true,
        name: true,
        phone: true,
        vehicleType: true,
        area: true,
        createdAt: true,
        contacted: true,
      },
    }),
    db.courierInterest.count(),
    db.courierInterest.count({ where: { contacted: false } }),
  ]);

  return (
    <CouriersShell
      title="عايزين يشتغلوا مناديب"
      subtitle={`ناس سابت رقمها من التطبيق وهي مستنية نفتح تسجيل المناديب. الإجمالي ${total}، ولسه ماتكلّمش معاهم ${waiting}.`}
      error={error}
    >
      <div className="flex flex-wrap gap-3">
        <Link
          href="/dashboard/admin/couriers/interest"
          className={`rounded-full border px-4 py-2 text-sm ${onlyNew ? "border-zinc-300" : "border-zinc-900 font-semibold"}`}
        >
          الكل ({total})
        </Link>
        <Link
          href="/dashboard/admin/couriers/interest?filter=new"
          className={`rounded-full border px-4 py-2 text-sm ${onlyNew ? "border-zinc-900 font-semibold" : "border-zinc-300"}`}
        >
          لسه ماتكلّمش معاهم ({waiting})
        </Link>
      </div>

      <section className="overflow-x-auto rounded-3xl border border-zinc-200 bg-white shadow-sm">
        <table className="w-full min-w-[640px] text-right text-sm">
          <thead className="bg-zinc-50 text-zinc-600">
            <tr>
              <th className="p-3">الاسم</th>
              <th className="p-3">الموبايل</th>
              <th className="p-3">المركبة</th>
              <th className="p-3">الحي</th>
              <th className="p-3">التاريخ</th>
              <th className="p-3">اتكلّمنا معاه؟</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-zinc-500">
                  لسه مفيش حد سابلنا رقمه.
                </td>
              </tr>
            ) : null}
            {rows.map((row) => (
              <tr key={row.id} className="border-t border-zinc-100">
                <td className="p-3 font-medium">{row.name}</td>
                <td className="p-3" dir="ltr">
                  {row.phone}
                </td>
                <td className="p-3">
                  {isCourierVehicleType(row.vehicleType)
                    ? COURIER_VEHICLE_LABELS[row.vehicleType]
                    : row.vehicleType}
                </td>
                <td className="p-3">{row.area ?? "—"}</td>
                <td className="p-3">{dateFmt.format(row.createdAt)}</td>
                <td className="p-3">
                  <form action={setCourierInterestContacted}>
                    <input type="hidden" name="id" value={row.id} />
                    <input
                      type="hidden"
                      name="contacted"
                      value={row.contacted ? "false" : "true"}
                    />
                    <button
                      type="submit"
                      className={row.contacted ? ghostButtonClass : buttonClass}
                    >
                      {row.contacted ? "اتكلّمنا ✓ (رجّعه)" : "علّم إننا كلّمناه"}
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </CouriersShell>
  );
}
