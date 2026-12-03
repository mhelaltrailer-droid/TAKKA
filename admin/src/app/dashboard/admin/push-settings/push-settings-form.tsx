"use client";

import { useState, useTransition } from "react";

import type { PushSettingsValues } from "@/lib/push-settings";

import { updatePushSettings } from "./actions";

const FIELDS: Array<{
  name: keyof PushSettingsValues;
  title: string;
  hint: string;
}> = [
  {
    name: "pushEnabled",
    title: "تشغيل الإشعارات (المفتاح الرئيسي)",
    hint: "لو اتقفل، مفيش أي إشعار موبايل هيتبعت لأي حد.",
  },
  {
    name: "kitchenNewOrderEnabled",
    title: "تنبيه عالي للمطبخ عند وصول طلب جديد",
    hint: "صوت إنذار على قناة مخصصة عشان المطبخ يلاحظ الطلب.",
  },
  {
    name: "customerUpdatesEnabled",
    title: "إشعارات تحديثات الطلب للعميل",
    hint: "تم القبول، جاهز / في الطريق، تم التسليم، الإلغاء، والرسائل.",
  },
  {
    name: "courierJobAlertsEnabled",
    title: "إشعارات المناديب (سِكّة)",
    hint: "توصيلة جديدة متاحة، وإلغاء توصيلة المندوب ماسكها. بتشتغل بس لما خدمة سِكّة مفعّلة.",
  },
];

export function PushSettingsForm({ initial }: { initial: PushSettingsValues }) {
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setSaved(false);
    startTransition(async () => {
      await updatePushSettings(formData);
      setSaved(true);
    });
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-5 rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm"
    >
      {FIELDS.map((field) => (
        <label key={field.name} className="flex items-start gap-3">
          <input
            type="checkbox"
            name={field.name}
            defaultChecked={initial[field.name]}
            className="mt-1 h-4 w-4"
          />
          <span>
            <span className="block text-sm font-semibold text-[#3b2418]">
              {field.title}
            </span>
            <span className="mt-1 block text-xs leading-6 text-zinc-500">
              {field.hint}
            </span>
          </span>
        </label>
      ))}
      {saved ? (
        <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          تم حفظ إعدادات الإشعارات.
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="rounded-full bg-[var(--brand-primary)] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
      >
        {pending ? "جارٍ الحفظ..." : "حفظ"}
      </button>
    </form>
  );
}
