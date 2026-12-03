import Link from "next/link";

const NAV = [
  { href: "/dashboard/admin/couriers", label: "المناديب" },
  { href: "/dashboard/admin/couriers/jobs", label: "توصيلات سِكّة" },
  { href: "/dashboard/admin/couriers/codes", label: "أكواد الإحالة" },
  { href: "/dashboard/admin/couriers/tree", label: "شجرة الشبكة" },
  { href: "/dashboard/admin/couriers/interest", label: "عايزين يشتغلوا مناديب" },
  { href: "/dashboard/admin/sekka-policy", label: "إعدادات سِكّة والتحقق" },
  { href: "/dashboard/admin", label: "لوحة الإدارة" },
];

export function CouriersShell({
  title,
  subtitle,
  error,
  children,
}: {
  title: string;
  subtitle?: string;
  error?: string | null;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-[var(--background)] px-6 py-10">
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <header className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-medium text-[var(--brand-secondary)]">
            Couriers · سِكّة
          </p>
          <h1 className="mt-2 text-3xl font-bold">{title}</h1>
          {subtitle ? (
            <p className="mt-3 text-sm leading-7 text-zinc-600">{subtitle}</p>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-3">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </header>
        {error ? (
          <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        ) : null}
        {children}
      </div>
    </main>
  );
}

export const inputClass =
  "w-full rounded-2xl border border-zinc-300 px-4 py-2 text-sm outline-none";
export const buttonClass =
  "rounded-full bg-[var(--brand-primary)] px-4 py-2 text-sm font-semibold text-white";
export const ghostButtonClass =
  "rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium";
