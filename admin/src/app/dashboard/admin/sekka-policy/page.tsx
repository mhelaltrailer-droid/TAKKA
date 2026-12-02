import { requireRole } from "@/lib/auth";
import { getSekkaPolicy } from "@/lib/sekka-policy";

import { CouriersShell } from "../couriers/ui";

import { SekkaPolicyForm } from "./sekka-policy-form";

export default async function AdminSekkaPolicyPage() {
  await requireRole(["admin"]);
  const policy = await getSekkaPolicy();

  return (
    <CouriersShell
      title="إعدادات سِكّة والتحقق"
      subtitle="مفاتيح التشغيل وحدود الإحالة وقاعدة بطاقة المطبخ. كل القيم دي من هنا بس، مفيش أرقام ثابتة في الكود."
    >
      <SekkaPolicyForm initial={policy} />
    </CouriersShell>
  );
}
