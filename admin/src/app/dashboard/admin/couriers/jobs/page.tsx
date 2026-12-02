import Link from "next/link";

import { requireRole } from "@/lib/auth";
import { COURIER_JOB_STATUS_LABELS, isActiveJobStatus } from "@/lib/courier-job-rules";
import { db } from "@/lib/db";

import { cancelJob, forceJobDelivered, unlockJobCode } from "../actions";
import { CouriersShell, buttonClass, ghostButtonClass, inputClass } from "../ui";

const dateFmt = new Intl.DateTimeFormat("ar-EG", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Africa/Cairo",
});

export default async function AdminCourierJobsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireRole(["admin"]);
  const { error } = await searchParams;
  const jobs = await db.courierJob.findMany({
    orderBy: { requestedAt: "desc" },
    take: 100,
    select: {
      id: true,
      status: true,
      deliveryFee: true,
      wrongCodeAttempts: true,
      codeLockedUntil: true,
      requestedAt: true,
      acceptedAt: true,
      pickedUpAt: true,
      deliveredAt: true,
      cancelReason: true,
      adminOverrideNote: true,
      order: {
        select: {
          orderNumber: true,
          status: true,
          totalAmount: true,
          kitchen: { select: { kitchenName: true } },
          customer: { select: { fullName: true } },
        },
      },
      courier: { select: { id: true, fullName: true, phoneNumber: true } },
    },
  });
  const now = new Date();

  return (
    <CouriersShell
      title="توصيلات سِكّة"
      subtitle="الطلبات اللي المطبخ أكّد إن حسابها كله وصل وطلب لها مندوب. المندوب بيقفل الطلب بكود العميل (4 أرقام). هنا تقدر تفك قفل الكود، أو تقفل الطلب يدوي في حالة خلاف، أو تلغي التوصيلة. كل حاجة بتتسجل."
      error={error}
    >
      <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
        {jobs.length === 0 ? (
          <p className="text-sm text-zinc-500">لسه مفيش توصيلات.</p>
        ) : (
          <ul className="space-y-4">
            {jobs.map((job) => {
              const locked = job.codeLockedUntil && job.codeLockedUntil > now;
              const active = isActiveJobStatus(job.status);
              return (
                <li key={job.id} className="rounded-2xl border border-zinc-200 p-4 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold">
                      {job.order.orderNumber} · {job.order.kitchen.kitchenName} ←{" "}
                      {job.order.customer.fullName}
                    </p>
                    <span className="rounded-full bg-zinc-100 px-3 py-1">
                      {COURIER_JOB_STATUS_LABELS[job.status]}
                    </span>
                  </div>
                  <p className="mt-2 text-zinc-600">
                    رسوم التوصيل: {job.deliveryFee.toString()} ج · طُلب{" "}
                    {dateFmt.format(job.requestedAt)}
                    {job.deliveredAt ? ` · اتسلّم ${dateFmt.format(job.deliveredAt)}` : ""}
                  </p>
                  {job.courier ? (
                    <p className="mt-1">
                      المندوب:{" "}
                      <Link className="underline" href={`/dashboard/admin/couriers/${job.courier.id}`}>
                        {job.courier.fullName}
                      </Link>{" "}
                      · {job.courier.phoneNumber}
                    </p>
                  ) : null}
                  {job.wrongCodeAttempts > 0 || locked ? (
                    <p className="mt-1 text-amber-700">
                      محاولات كود غلط: {job.wrongCodeAttempts}
                      {locked ? ` · مقفول لحد ${dateFmt.format(job.codeLockedUntil!)}` : ""}
                    </p>
                  ) : null}
                  {job.adminOverrideNote ? (
                    <p className="mt-1 text-zinc-500">ملاحظة الأدمن: {job.adminOverrideNote}</p>
                  ) : null}
                  {active ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {locked || job.wrongCodeAttempts > 0 ? (
                        <form action={unlockJobCode}>
                          <input type="hidden" name="jobId" value={job.id} />
                          <button className={ghostButtonClass}>فك قفل الكود</button>
                        </form>
                      ) : null}
                      <form action={forceJobDelivered} className="flex flex-wrap gap-2">
                        <input type="hidden" name="jobId" value={job.id} />
                        <input name="note" placeholder="سبب القفل من غير كود" className={inputClass} />
                        <button className={buttonClass}>اتسلّم (يدوي)</button>
                      </form>
                      <form action={cancelJob} className="flex flex-wrap gap-2">
                        <input type="hidden" name="jobId" value={job.id} />
                        <input name="note" placeholder="سبب الإلغاء" className={inputClass} />
                        <button className={ghostButtonClass}>إلغاء التوصيلة</button>
                      </form>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </CouriersShell>
  );
}
