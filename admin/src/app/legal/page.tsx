import type { Metadata } from "next";
import Link from "next/link";

import {
  LegalList,
  LegalSection,
  LegalShell,
} from "@/components/legal/legal-shell";
import {
  LEGAL_EFFECTIVE_DATE_AR,
  LEGAL_EFFECTIVE_DATE_EN,
  LEGAL_ORIGIN,
  LEGAL_PATHS,
  legalAbsoluteUrl,
} from "@/lib/legal-meta";

export const metadata: Metadata = {
  metadataBase: new URL(LEGAL_ORIGIN),
  title: "المركز القانوني | تكّة",
  description:
    "Privacy Policy, Terms of Service, and account deletion information for Takka (تكّة).",
  openGraph: {
    title: "Legal Center | Takka",
    description:
      "Privacy Policy, Terms of Service, and account deletion for Takka.",
    url: legalAbsoluteUrl(LEGAL_PATHS.hub),
    siteName: "تكّة",
    locale: "ar_EG",
    type: "website",
  },
};

export default function LegalHubPage() {
  return (
    <LegalShell
      active="hub"
      titleAr="المركز القانوني"
      titleEn="Legal Center"
      ar={
        <>
          <p>
            مرحبًا بك في المركز القانوني لمنصة <strong>تكّة</strong>. من هنا
            تقدر تطلع على سياسة الخصوصية، وشروط الاستخدام، وطريقة حذف الحساب
            والبيانات المرتبطة به.
          </p>
          <p className="text-sm text-[#7A5644]">
            تاريخ السريان: {LEGAL_EFFECTIVE_DATE_AR}
          </p>
          <LegalSection title="الصفحات">
            <LegalList
              items={[
                "سياسة الخصوصية — ما البيانات اللي بنجمعها وإزاي بنستخدمها.",
                "شروط الاستخدام — قواعد استخدام المنصة ونزاعات المرحلة الأولى.",
                "حذف الحساب — خطوات حذف حسابك وبياناتك (مطلوب لمتجر Google Play).",
              ]}
            />
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href={LEGAL_PATHS.privacy}
                className="rounded-xl bg-[#F07216] px-4 py-2 text-sm font-bold text-white"
              >
                سياسة الخصوصية
              </Link>
              <Link
                href={LEGAL_PATHS.terms}
                className="rounded-xl border border-[#F07216] px-4 py-2 text-sm font-bold text-[#F07216]"
              >
                شروط الاستخدام
              </Link>
              <Link
                href={LEGAL_PATHS.deleteAccount}
                className="rounded-xl border border-[#5C3016]/20 px-4 py-2 text-sm font-bold text-[#5C3016]"
              >
                حذف الحساب
              </Link>
            </div>
          </LegalSection>
        </>
      }
      en={
        <>
          <p>
            Welcome to the Legal Center for <strong>Takka</strong> (تكّة). Here
            you can read our Privacy Policy, Terms of Service, and how to delete
            your account and related data.
          </p>
          <p className="text-sm text-[#7A5644]">
            Effective date: {LEGAL_EFFECTIVE_DATE_EN}
          </p>
          <LegalSection title="Pages">
            <LegalList
              items={[
                "Privacy Policy — what data we collect and how we use it.",
                "Terms of Service — marketplace rules and Phase-1 dispute handling.",
                "Delete Account — how to erase your account and data (required by Google Play).",
              ]}
            />
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href={LEGAL_PATHS.privacy}
                className="rounded-xl bg-[#F07216] px-4 py-2 text-sm font-bold text-white"
              >
                Privacy Policy
              </Link>
              <Link
                href={LEGAL_PATHS.terms}
                className="rounded-xl border border-[#F07216] px-4 py-2 text-sm font-bold text-[#F07216]"
              >
                Terms of Service
              </Link>
              <Link
                href={LEGAL_PATHS.deleteAccount}
                className="rounded-xl border border-[#5C3016]/20 px-4 py-2 text-sm font-bold text-[#5C3016]"
              >
                Delete Account
              </Link>
            </div>
          </LegalSection>
        </>
      }
    />
  );
}
