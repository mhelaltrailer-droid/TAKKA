import { CourierStatus } from "@prisma/client";
import Link from "next/link";
import { notFound } from "next/navigation";

import { requireRole } from "@/lib/auth";
import { effectiveMaxUses, uplineIds } from "@/lib/courier-referral";
import {
  COURIER_STATUS_LABELS,
  VEHICLE_LABELS,
  branchPrefix,
} from "@/lib/courier-review";
import { PrivateDocumentImage } from "@/components/private-document-image";
import { COURIER_DOCUMENT_LABELS, missingRequiredDocuments } from "@/lib/courier-readiness";
import { db } from "@/lib/db";
import { getSekkaPolicy } from "@/lib/sekka-policy";

import {
  acceptCourier,
  freezeBranch,
  reactivateCourier,
  rejectCourier,
  releaseReferralSlot,
  reviewCourierDocument,
  saveInterview,
  setCodeCap,
  suspendCourier,
  unfreezeBranch,
} from "../actions";
import {
  CouriersShell,
  buttonClass,
  ghostButtonClass,
  inputClass,
} from "../ui";

export default async function AdminCourierDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await requireRole(["admin"]);
  const { id } = await params;
  const { error } = await searchParams;

  const courier = await db.courierProfile.findUnique({
    where: { id },
    include: {
      user: { select: { email: true } },
      referrer: { select: { id: true, fullName: true } },
      referralCodeUsed: { select: { code: true, kind: true, label: true } },
      ownedCodes: true,
      documents: { orderBy: { createdAt: "asc" } },
      referred: {
        orderBy: { createdAt: "desc" },
        select: { id: true, fullName: true, status: true, createdAt: true },
      },
    },
  });
  if (!courier) notFound();

  const policy = await getSekkaPolicy();
  const missingDocs = missingRequiredDocuments(courier.documents);
  const uplineProfiles = await db.courierProfile.findMany({
    where: { id: { in: uplineIds(courier.path) } },
    select: { id: true, fullName: true, status: true },
  });
  const upline = uplineIds(courier.path)
    .map((uid) => uplineProfiles.find((p) => p.id === uid))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  const branchSize = await db.courierProfile.count({
    where: { path: { startsWith: branchPrefix(courier) } },
  });

  const sharedInstall = courier.installId
    ? await db.courierProfile.findMany({
        where: { installId: courier.installId, id: { not: courier.id } },
        select: { id: true, fullName: true },
        take: 10,
      })
    : [];

  const ownCode = courier.ownedCodes[0] ?? null;
  const isPending = courier.status === CourierStatus.PENDING;

  return (
    <CouriersShell
      title={courier.fullName}
      subtitle={`${COURIER_STATUS_LABELS[courier.status]} · ${VEHICLE_LABELS[courier.vehicleType] ?? courier.vehicleType}`}
      error={error}
    >
      {courier.flaggedReason ? (
        <p className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          ⚠️ {courier.flaggedReason}
        </p>
      ) : null}

      <section className="grid gap-4 rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm md:grid-cols-2">
        <h2 className="text-lg font-bold md:col-span-2">البيانات</h2>
        <p className="text-sm">
          الموبايل: <span dir="ltr">{courier.phoneNumber}</span>
        </p>
        <p className="text-sm">الإيميل: {courier.user.email ?? "—"}</p>
        <p className="text-sm">
          الموبايل متأكد يدوي:{" "}
          {courier.phoneVerifiedAt
            ? `✅ ${courier.phoneVerifiedAt.toLocaleString("ar-EG")}`
            : "لسه"}
        </p>
        <p className="text-sm">
          الرقم القومي: متخزّن كهاش (للتأكد من التكرار بس)
        </p>
        {sharedInstall.length > 0 ? (
          <p className="text-sm text-red-700 md:col-span-2">
            نفس الجهاز اتسجّل منه:{" "}
            {sharedInstall.map((s, i) => (
              <span key={s.id}>
                {i > 0 ? "، " : ""}
                <Link
                  href={`/dashboard/admin/couriers/${s.id}`}
                  className="underline"
                >
                  {s.fullName}
                </Link>
              </span>
            ))}
          </p>
        ) : null}
        {courier.rejectionReason ? (
          <p className="text-sm md:col-span-2">
            سبب الرفض: {courier.rejectionReason}
          </p>
        ) : null}
        {courier.suspendedReason ? (
          <p className="text-sm md:col-span-2">
            سبب الإيقاف: {courier.suspendedReason}
          </p>
        ) : null}
      </section>

      <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold">جه من طرف مين (upline)</h2>
        <p className="mt-2 text-sm leading-8">
          {courier.referralCodeUsed ? (
            <>
              الكود المستخدم:{" "}
              <span className="font-mono" dir="ltr">
                {courier.referralCodeUsed.code}
              </span>{" "}
              ·{" "}
            </>
          ) : (
            "من غير كود · "
          )}
          العمق {courier.depth}
        </p>
        <p className="mt-2 text-sm leading-8">
          {courier.seedLabel ? <>بذرة «{courier.seedLabel}»</> : "—"}
          {upline.map((u) => (
            <span key={u.id}>
              {" ← "}
              <Link
                href={`/dashboard/admin/couriers/${u.id}`}
                className="underline"
              >
                {u.fullName}
              </Link>{" "}
              ({COURIER_STATUS_LABELS[u.status]})
            </span>
          ))}
          {" ← "}
          <strong>{courier.fullName}</strong>
        </p>
      </section>

      <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold">
          اللي جابهم ({courier.referred.length}) · الفرع كله ({branchSize})
        </h2>
        {courier.referred.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-500">لسه مجابش حد.</p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm">
            {courier.referred.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/dashboard/admin/couriers/${r.id}`}
                  className="underline"
                >
                  {r.fullName}
                </Link>{" "}
                · {COURIER_STATUS_LABELS[r.status]}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 flex flex-wrap gap-3">
          <form action={freezeBranch}>
            <input type="hidden" name="courierId" value={courier.id} />
            <button className={ghostButtonClass}>تجميد الفرع كله</button>
          </form>
          <form action={unfreezeBranch}>
            <input type="hidden" name="courierId" value={courier.id} />
            <button className={ghostButtonClass}>فك تجميد الفرع</button>
          </form>
          {courier.referralCodeUsedId ? (
            <form action={releaseReferralSlot}>
              <input type="hidden" name="courierId" value={courier.id} />
              <button className={ghostButtonClass}>
                رجّع الخانة للكود اللي جه منه
              </button>
            </form>
          ) : null}
        </div>
      </section>

      <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold">كود المندوب نفسه</h2>
        {ownCode ? (
          <div className="mt-2 space-y-3 text-sm">
            <p>
              <span className="font-mono" dir="ltr">
                {ownCode.code}
              </span>{" "}
              · {ownCode.usedCount} /{" "}
              {effectiveMaxUses(
                ownCode.maxUsesOverride,
                policy.referralDefaultMaxUses,
              )}{" "}
              · {ownCode.status === "ACTIVE" ? "شغّال" : "مجمّد/ملغي"}
            </p>
            <form action={setCodeCap} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="codeId" value={ownCode.id} />
              <input
                type="hidden"
                name="returnTo"
                value={`/dashboard/admin/couriers/${courier.id}`}
              />
              <label>
                حد خاص بالمندوب ده:{" "}
                <input
                  name="maxUses"
                  type="number"
                  min={0}
                  max={1000}
                  defaultValue={ownCode.maxUsesOverride ?? ""}
                  placeholder="افتراضي"
                  className="w-28 rounded-xl border border-zinc-300 px-2 py-1"
                />
              </label>
              <button className={ghostButtonClass}>حفظ</button>
            </form>
          </div>
        ) : (
          <p className="mt-2 text-sm text-zinc-500">
            الكود بيتولّد أول ما المندوب يتقبل.
          </p>
        )}
      </section>

      <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold">المستندات</h2>
        {missingDocs.length > 0 ? (
          <p className="mt-2 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
            ناقص: {missingDocs.map((t) => COURIER_DOCUMENT_LABELS[t]).join("، ")}.
            المندوب مش هيقدر يستلم أول طلب قبل ما يرفعهم.
          </p>
        ) : null}
        {courier.documents.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-500">
            لسه مفيش مستندات مرفوعة من التطبيق.
          </p>
        ) : (
          <ul className="mt-3 space-y-5">
            {courier.documents.map((d) => (
              <li key={d.id} className="rounded-2xl border border-zinc-200 p-4">
                <p className="text-sm font-bold">
                  {COURIER_DOCUMENT_LABELS[d.documentType]} ·{" "}
                  <span className="font-normal text-zinc-600">
                    {d.verificationStatus === "APPROVED"
                      ? "تمت الموافقة"
                      : d.verificationStatus === "REJECTED"
                        ? "مرفوضة (المندوب هيرفعها تاني)"
                        : "قيد المراجعة"}
                  </span>
                </p>
                <PrivateDocumentImage
                  storedUrl={d.fileUrl}
                  alt={COURIER_DOCUMENT_LABELS[d.documentType]}
                />
                <form action={reviewCourierDocument} className="mt-3 flex flex-wrap gap-2">
                  <input type="hidden" name="courierId" value={courier.id} />
                  <input type="hidden" name="documentId" value={d.id} />
                  <input
                    name="notes"
                    placeholder="سبب الرفض (لو هترفض)"
                    defaultValue={d.reviewNotes ?? ""}
                    className={inputClass}
                  />
                  <button name="decision" value="APPROVED" className={buttonClass}>
                    موافقة
                  </button>
                  <button name="decision" value="REJECTED" className={ghostButtonClass}>
                    رفض الصورة
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold">المراجعة اليدوية (مكالمة + مقابلة سريعة)</h2>
        <p className="mt-1 text-sm text-zinc-600">
          اتصل بالمندوب على الرقم، راجع معاه بياناته، وتأكد إنه مش نفس الشخص بحساب تاني (الأنظمة بتمنع تكرار الرقم القومي والموبايل أوتوماتيك).
        </p>
        <form action={saveInterview} className="mt-4 space-y-3">
          <input type="hidden" name="courierId" value={courier.id} />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="phoneVerified"
              defaultChecked={Boolean(courier.phoneVerifiedAt)}
            />
            اتصلت بالمندوب وأكدت إن الرقم بتاعه
          </label>
          <textarea
            name="interviewNotes"
            rows={4}
            defaultValue={courier.interviewNotes ?? ""}
            placeholder="ملاحظات المقابلة السريعة"
            className={inputClass}
          />
          <button className={buttonClass}>حفظ الملاحظات</button>
        </form>

        {isPending ? (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <form action={acceptCourier}>
              <input type="hidden" name="courierId" value={courier.id} />
              <button className={buttonClass}>✅ قبول المندوب</button>
              <p className="mt-1 text-xs text-zinc-500">
                لازم تأكيد المكالمة وملاحظات محفوظة. بيتولّد له كود إحالة.
              </p>
            </form>
            <form action={rejectCourier} className="space-y-2">
              <input type="hidden" name="courierId" value={courier.id} />
              <input
                name="reason"
                placeholder="سبب الرفض"
                className={inputClass}
              />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="releaseSlot" defaultChecked />
                رجّع الخانة للكود
              </label>
              <button className={ghostButtonClass}>❌ رفض</button>
            </form>
          </div>
        ) : null}
      </section>

      {courier.status === CourierStatus.ACCEPTED ? (
        <form
          action={suspendCourier}
          className="flex flex-wrap items-center gap-2 rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm"
        >
          <input type="hidden" name="courierId" value={courier.id} />
          <input name="reason" placeholder="سبب الإيقاف" className="w-72 rounded-2xl border border-zinc-300 px-4 py-2 text-sm" />
          <button className={ghostButtonClass}>إيقاف المندوب</button>
        </form>
      ) : null}
      {courier.status === CourierStatus.SUSPENDED ? (
        <form action={reactivateCourier} className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
          <input type="hidden" name="courierId" value={courier.id} />
          <button className={buttonClass}>إعادة التفعيل</button>
        </form>
      ) : null}
    </CouriersShell>
  );
}
