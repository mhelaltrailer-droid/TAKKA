import Link from "next/link";

import { LEGAL_PATHS } from "@/lib/legal-meta";

/** Compact Privacy / Terms / Delete links for auth and account screens. */
export function LegalFooterLinks({
  className = "text-center text-xs leading-6 text-[#6b4a3a]",
}: {
  className?: string;
}) {
  return (
    <p className={className}>
      <Link
        href={LEGAL_PATHS.privacy}
        className="font-semibold text-[var(--brand-secondary)] underline underline-offset-2"
      >
        سياسة الخصوصية
      </Link>
      {" · "}
      <Link
        href={LEGAL_PATHS.terms}
        className="font-semibold text-[var(--brand-secondary)] underline underline-offset-2"
      >
        شروط الاستخدام
      </Link>
      {" · "}
      <Link
        href={LEGAL_PATHS.deleteAccount}
        className="font-semibold text-[var(--brand-secondary)] underline underline-offset-2"
      >
        حذف الحساب
      </Link>
    </p>
  );
}
