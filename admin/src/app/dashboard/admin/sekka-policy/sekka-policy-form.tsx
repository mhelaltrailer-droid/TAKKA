"use client";

import { useState, useTransition } from "react";

import {
  COURIER_VEHICLE_LABELS,
  COURIER_VEHICLE_TYPES,
} from "@/lib/courier-vehicles";
import { DEFAULT_FOOD_SAFETY_PLEDGE_TEXT } from "@/lib/food-safety-pledge";
import {
  FOOD_SAFETY_PLEDGE_TEXT_MAX,
  type SekkaPolicyValues,
} from "@/lib/sekka-policy-rules";

import { updateSekkaPolicy } from "../couriers/actions";

type BoolKey =
  | "sekkaEnabled"
  | "courierSignupEnabled"
  | "referralRequireCode"
  | "kitchenIdEnforcementEnabled"
  | "foodSafetyPledgeRequired";
type NumKey = Exclude<
  keyof SekkaPolicyValues,
  BoolKey | "foodSafetyPledgeText" | "enabledVehicleTypes"
>;

const SWITCHES: Array<{ name: BoolKey; label: string; hint: string }> = [
  {
    name: "sekkaEnabled",
    label: "تشغيل خدمة سِكّة",
    hint: "المفتاح الرئيسي لخدمة المشاوير وتوصيل المناديب. مقفول لحد ما نكون جاهزين.",
  },
  {
    name: "courierSignupEnabled",
    label: "فتح تسجيل المناديب",
    hint: "لو مقفول، التسجيل بيرفض حتى لو معاه كود.",
  },
  {
    name: "referralRequireCode",
    label: "كود الإحالة إجباري",
    hint: "مفيش تسجيل عشوائي. الأكواد الأولى بتتعمل من «أكواد الإحالة».",
  },
  {
    name: "kitchenIdEnforcementEnabled",
    label: "تفعيل قاعدة بطاقة المطبخ",
    hint: "المطبخ بيتحذّر ثم بيتمنع من قبول طلبات جديدة لحد ما يرفع البطاقة.",
  },
  {
    name: "foodSafetyPledgeRequired",
    label: "تعهد سلامة الغذاء إجباري على المطابخ",
    hint: "مقفول افتراضيًا: التعهد بيظهر للمطبخ اختياري. لو فتحته، المطبخ اللي موافقش على النسخة الحالية مايقدرش يقبل طلبات جديدة.",
  },
];

const NUMBERS: Array<{ name: NumKey; label: string; hint: string }> = [
  {
    name: "referralDefaultMaxUses",
    label: "الحد الأقصى لاستخدام كل كود",
    hint: "الافتراضي 10. تقدر تعمل استثناء لكود أو مندوب بعينه.",
  },
  {
    name: "referralMaxSignupsPerHour",
    label: "أقصى تسجيلات على الكود في الساعة",
    hint: "لو اتعدّى، الكود بيتجمّد تلقائيًا لحد مراجعتك.",
  },
  {
    name: "referralCodeUnlockJobs",
    label: "توصيلات لازم المندوب يخلّصها قبل ما كوده يشتغل",
    hint: "0 = الكود يشتغل أول ما المندوب يتقبل.",
  },
  {
    name: "kitchenIdWarnAfterOrders",
    label: "تحذير المطبخ لرفع البطاقة بعد (طلبات مكتملة)",
    hint: "الافتراضي 20.",
  },
  {
    name: "kitchenIdBlockAfterOrders",
    label: "منع قبول طلبات جديدة بعد (طلبات مكتملة)",
    hint: "الافتراضي 25. لازم يبقى أكبر من التحذير. الطلبات الشغّالة بتكمّل عادي.",
  },
  {
    name: "deliveryCodeMaxAttempts",
    label: "محاولات كود الاستلام الغلط قبل القفل",
    hint: "الافتراضي 5. بعدها الكود بيتقفل مؤقتًا والأدمن يقدر يفكّه أو يقفل الطلب يدوي.",
  },
  {
    name: "deliveryCodeLockMinutes",
    label: "مدة قفل كود الاستلام (دقايق)",
    hint: "الافتراضي 15.",
  },
  {
    name: "courierMaxActiveJobs",
    label: "عدد الطلبات اللي المندوب يمسكها في نفس الوقت",
    hint: "الافتراضي 1.",
  },
  {
    name: "foodSafetyPledgeVersion",
    label: "رقم نسخة تعهد سلامة الغذاء",
    hint: "زوّده لما تغيّر النص وعايز كل المطابخ توافق من جديد.",
  },
];

export function SekkaPolicyForm({ initial }: { initial: SekkaPolicyValues }) {
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setSaved(false);
    startTransition(async () => {
      const result = await updateSekkaPolicy(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setError(null);
      setSaved(true);
    });
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-5 rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm"
    >
      {SWITCHES.map((item) => (
        <label key={item.name} className="block">
          <span className="flex items-center gap-3 text-sm font-semibold text-[#3b2418]">
            <input
              type="checkbox"
              name={item.name}
              defaultChecked={initial[item.name]}
            />
            {item.label}
          </span>
          <span className="mt-1 block text-xs leading-6 text-zinc-500">
            {item.hint}
          </span>
        </label>
      ))}
      {NUMBERS.map((item) => (
        <label key={item.name} className="block">
          <span className="text-sm font-semibold text-[#3b2418]">
            {item.label}
          </span>
          <input
            name={item.name}
            type="number"
            min={0}
            required
            defaultValue={initial[item.name]}
            className="mt-2 w-full rounded-2xl border border-zinc-300 px-4 py-3 outline-none"
          />
          <span className="mt-1 block text-xs leading-6 text-zinc-500">
            {item.hint}
          </span>
        </label>
      ))}
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-[#3b2418]">
          وسائل التوصيل المتاحة للمناديب
        </legend>
        {COURIER_VEHICLE_TYPES.map((type) => (
          <label
            key={type}
            className="flex items-center gap-3 text-sm text-[#3b2418]"
          >
            <input
              type="checkbox"
              name={`vehicle_${type}`}
              defaultChecked={initial.enabledVehicleTypes.includes(type)}
            />
            {COURIER_VEHICLE_LABELS[type]}
          </label>
        ))}
        <span className="block text-xs leading-6 text-zinc-500">
          المناديب الجداد بيختاروا من المفعّل بس. اللي اتسجّل قبل كده بيكمّل
          بوسيلته حتى لو اتقفلت. لازم وسيلة واحدة على الأقل تفضل مفعّلة.
        </span>
      </fieldset>
      <label className="block">
        <span className="text-sm font-semibold text-[#3b2418]">
          نص تعهد سلامة الغذاء
        </span>
        <textarea
          name="foodSafetyPledgeText"
          rows={7}
          maxLength={FOOD_SAFETY_PLEDGE_TEXT_MAX}
          defaultValue={initial.foodSafetyPledgeText}
          placeholder={DEFAULT_FOOD_SAFETY_PLEDGE_TEXT}
          className="mt-2 w-full rounded-2xl border border-zinc-300 px-4 py-3 outline-none"
        />
        <span className="mt-1 block text-xs leading-6 text-zinc-500">
          سيبه فاضي عشان يظهر النص الافتراضي (الظاهر باهت فوق). بيظهر للمطبخ في التطبيق.
        </span>
      </label>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {saved ? <p className="text-sm text-green-700">اتحفظ.</p> : null}
      <button
        type="submit"
        disabled={pending}
        className="rounded-full bg-[var(--brand-primary)] px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
      >
        {pending ? "جاري الحفظ…" : "حفظ"}
      </button>
    </form>
  );
}
