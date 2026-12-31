"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";

import {
  LEGAL_PATHS,
  LEGAL_SUPPORT_EMAIL,
  LEGAL_SUPPORT_WHATSAPP_DISPLAY,
  LEGAL_SUPPORT_WHATSAPP_URL,
} from "@/lib/legal-meta";

export type LegalLang = "ar" | "en";

type LegalShellProps = {
  active: "hub" | "privacy" | "terms" | "delete-account";
  titleAr: string;
  titleEn: string;
  ar: ReactNode;
  en: ReactNode;
};

const NAV = [
  { key: "hub" as const, href: LEGAL_PATHS.hub, ar: "المركز القانوني", en: "Legal Center" },
  {
    key: "privacy" as const,
    href: LEGAL_PATHS.privacy,
    ar: "سياسة الخصوصية",
    en: "Privacy Policy",
  },
  {
    key: "terms" as const,
    href: LEGAL_PATHS.terms,
    ar: "شروط الاستخدام",
    en: "Terms of Service",
  },
  {
    key: "delete-account" as const,
    href: LEGAL_PATHS.deleteAccount,
    ar: "حذف الحساب",
    en: "Delete Account",
  },
];

export function LegalShell({
  active,
  titleAr,
  titleEn,
  ar,
  en,
}: LegalShellProps) {
  const [lang, setLang] = useState<LegalLang>("ar");
  const isAr = lang === "ar";

  const copy = useMemo(
    () =>
      isAr
        ? {
            brand: "تكّة",
            title: titleAr,
            langToggle: "English",
            langAria: "Switch to English",
            support: "الدعم",
            email: "البريد",
            whatsapp: "واتساب",
            home: "العودة لتكّة",
          }
        : {
            brand: "Takka",
            title: titleEn,
            langToggle: "العربية",
            langAria: "التبديل إلى العربية",
            support: "Support",
            email: "Email",
            whatsapp: "WhatsApp",
            home: "Back to Takka",
          },
    [isAr, titleAr, titleEn],
  );

  return (
    <main
      className="relative min-h-screen bg-[#FEFAEE] text-[#3B2418]"
      dir={isAr ? "rtl" : "ltr"}
      lang={isAr ? "ar" : "en"}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top,_#F0721633,_transparent_70%)]"
        aria-hidden
      />

      <div className="relative mx-auto w-full max-w-3xl px-5 py-8 md:py-12">
        <header className="mb-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/"
              className="text-2xl font-extrabold tracking-tight text-[#F07216] md:text-3xl"
            >
              {copy.brand}
            </Link>
            <button
              type="button"
              onClick={() => setLang(isAr ? "en" : "ar")}
              className="rounded-xl border border-[#5C3016]/20 bg-white px-3 py-2 text-sm font-bold text-[#5C3016] transition hover:border-[#F07216]"
              aria-label={copy.langAria}
            >
              {copy.langToggle}
            </button>
          </div>

          <div>
            <p className="text-sm font-semibold text-[#F07216]">
              {isAr ? "المركز القانوني" : "Legal Center"}
            </p>
            <h1 className="mt-1 text-3xl font-extrabold leading-tight md:text-4xl">
              {copy.title}
            </h1>
          </div>

          <nav
            aria-label={isAr ? "صفحات قانونية" : "Legal pages"}
            className="flex flex-wrap gap-2"
          >
            {NAV.map((item) => {
              const selected = item.key === active;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={
                    selected
                      ? "rounded-xl bg-[#F07216] px-3 py-2 text-sm font-bold text-white"
                      : "rounded-xl border border-[#5C3016]/15 bg-white px-3 py-2 text-sm font-bold text-[#5C3016] transition hover:border-[#F07216]"
                  }
                >
                  {isAr ? item.ar : item.en}
                </Link>
              );
            })}
          </nav>
        </header>

        <article className="space-y-6 rounded-3xl border border-[#5C3016]/12 bg-white p-5 shadow-sm md:p-8">
          {isAr ? ar : en}
        </article>

        <footer className="mt-8 space-y-3 text-sm leading-7 text-[#5C3016]">
          <p className="font-bold">{copy.support}</p>
          <p>
            {copy.email}:{" "}
            <a
              href={`mailto:${LEGAL_SUPPORT_EMAIL}`}
              className="font-semibold text-[#F07216] underline underline-offset-2"
              dir="ltr"
            >
              {LEGAL_SUPPORT_EMAIL}
            </a>
          </p>
          <p>
            {copy.whatsapp}:{" "}
            <a
              href={LEGAL_SUPPORT_WHATSAPP_URL}
              className="font-semibold text-[#F07216] underline underline-offset-2"
              dir="ltr"
              target="_blank"
              rel="noreferrer"
            >
              {LEGAL_SUPPORT_WHATSAPP_DISPLAY}
            </a>
          </p>
          <p>
            <Link href="/" className="font-semibold text-[#F07216] underline underline-offset-2">
              {copy.home}
            </Link>
          </p>
        </footer>
      </div>
    </main>
  );
}

export function LegalSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-extrabold text-[#3B2418]">{title}</h2>
      <div className="space-y-3 text-[15px] leading-8 text-[#5C3016]">
        {children}
      </div>
    </section>
  );
}

export function LegalList({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-2 ps-5">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}
