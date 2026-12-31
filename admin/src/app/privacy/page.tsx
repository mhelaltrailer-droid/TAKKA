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
  LEGAL_SUPPORT_EMAIL,
  LEGAL_SUPPORT_WHATSAPP_DISPLAY,
  LEGAL_SUPPORT_WHATSAPP_URL,
  legalAbsoluteUrl,
} from "@/lib/legal-meta";

export const metadata: Metadata = {
  metadataBase: new URL(LEGAL_ORIGIN),
  title: "سياسة الخصوصية | تكّة",
  description:
    "Takka Privacy Policy aligned with Egypt PDPL No. 151 of 2020. Data we collect, how we use it, and your rights.",
  openGraph: {
    title: "Privacy Policy | Takka",
    description:
      "How Takka collects and uses personal data, and your rights under Egyptian PDPL.",
    url: legalAbsoluteUrl(LEGAL_PATHS.privacy),
    siteName: "تكّة",
    locale: "ar_EG",
    type: "website",
  },
};

export default function PrivacyPage() {
  return (
    <LegalShell
      active="privacy"
      titleAr="سياسة الخصوصية"
      titleEn="Privacy Policy"
      ar={
          <>
            <p>
              توضّح سياسة الخصوصية دي إزاي منصة <strong>تكّة</strong> بتجمع
              البيانات الشخصية وتستخدمها وتحميها. بنلتزم بمبادئ قانون حماية
              البيانات الشخصية المصري رقم ١٥١ لسنة ٢٠٢٠ (PDPL) قدر الإمكان في
              تشغيل المنصة.
            </p>
            <p className="text-sm text-[#7A5644]">
              تاريخ السريان: {LEGAL_EFFECTIVE_DATE_AR}
            </p>

            <LegalSection title="١) من نحن">
              <p>
                <strong>تكّة</strong> منصة رقمية بتربط العملاء بمطابخ منزلية
                مستقلة لطلب الأكل البيتي. تكّة مش بتبيع الأكل بنفسها؛ دورها
                تسهيل الطلب والتواصل عبر التطبيق والموقع.
              </p>
            </LegalSection>

            <LegalSection title="٢) البيانات اللي بنجمعها">
              <p>بنجمع بس البيانات اللازمة لتشغيل الخدمة، وهي عادةً:</p>
              <LegalList
                items={[
                  "بيانات الحساب: الاسم الكامل، رقم الهاتف، والبريد الإلكتروني (عبر مزوّد المصادقة Clerk).",
                  "عناوين التوصيل المحفوظة: الحي، وصف العنوان، وعلامات اختيارية، وإحداثيات موقع اختيارية لما تختار تحديد الموقع بنفسك لحظة إضافة/تأكيد العنوان.",
                  "سجلات الطلبات: الأصناف، المبالغ، حالة الطلب، ملاحظاتك، ووسائل التواصل المرتبطة بالطلب.",
                  "بيانات المطبخ (لأصحاب المطابخ): اسم المطبخ، الوصف، العنوان، رقم التواصل، صور الشعار/الغلاف/الأطباق، ومستندات أو صور مرتبطة بالملف.",
                  "رموز إشعارات الدفع (FCM) على جهازك عشان نبعتلك تنبيهات الطلب والحساب.",
                  "وسائط مرفوعة (صور أطباق، إثبات دفع العربون، وغيرها) وتتخزّن على Cloudflare R2.",
                  "سجلات تقنية محدودة لتشخيص الأعطال (مثل Sentry) بدون بيع بياناتك.",
                ]}
              />
              <p>
                <strong>مهم:</strong> تكّة ما بتتبّعش موقعك في الخلفية. أي موقع
                بيتحفظ بيكون بموافقتك ووقت ما تستخدم ميزة تحديد الموقع أو تثبيت
                عنوان التوصيل/موقع المطبخ — مش تتبّع مستمر.
              </p>
            </LegalSection>

            <LegalSection title="٣) ليه بنستخدم البيانات">
              <LegalList
                items={[
                  "إنشاء حسابك وتأمينه وإدارة الجلسات.",
                  "عرض المطابخ القريبة وتنفيذ الطلبات والتواصل بخصوصها.",
                  "إرسال إشعارات ضرورية عن حالة الطلب والحساب.",
                  "مراجعة واعتماد المطابخ والأطباق وتحسين جودة الخدمة.",
                  "الرد على الشكاوى والنزاعات ومنع الاحتيال وإساءة الاستخدام.",
                  "الالتزام بالمتطلبات القانونية المعمول بها.",
                ]}
              />
            </LegalSection>

            <LegalSection title="٤) المشاركة والجهات اللي بنتعامل معاها">
              <p>
                مش بنبيع بياناتك الشخصية. بنشارك بيانات محدودة بس لما يكون ده
                ضروري للخدمة:
              </p>
              <LegalList
                items={[
                  "المطبخ المنزلي اللي بيستلم طلبك (عشان يحضّر ويوصّل/يجهّز الاستلام).",
                  "مزوّدو بنية تحتية أساسيون: Clerk (المصادقة)، Cloudflare R2 (تخزين الوسائط)، Firebase Cloud Messaging (الإشعارات)، وخدمات الاستضافة/قاعدة البيانات اللي بتشغّل المنصة.",
                  "السلطات المختصة لو في التزام قانوني واضح.",
                ]}
              />
            </LegalSection>

            <LegalSection title="٥) الاحتفاظ والأمان">
              <p>
                بنحتفظ بالبيانات طول ما حسابك شغال وللمدة اللازمة لتقديم الخدمة
                أو تسوية النزاعات أو الالتزام القانوني. بنطبّق ضوابط تقنية
                وتنظيمية مناسبة لحماية البيانات من الوصول غير المصرح به.
              </p>
            </LegalSection>

            <LegalSection title="٦) حقوقك">
              <p>تقدر تطلب:</p>
              <LegalList
                items={[
                  "الاطلاع على بياناتك الشخصية اللي عندنا.",
                  "تصحيح البيانات غير الدقيقة.",
                  "حذف الحساب والبيانات المرتبطة (شوف صفحة حذف الحساب).",
                  "الاعتراض أو تقييد معالجة معيّنة حيث ينطبق القانون.",
                ]}
              />
              <p>
                للتواصل:{" "}
                <a
                  className="font-semibold text-[#F07216] underline"
                  href={`mailto:${LEGAL_SUPPORT_EMAIL}`}
                  dir="ltr"
                >
                  {LEGAL_SUPPORT_EMAIL}
                </a>{" "}
                أو واتساب{" "}
                <a
                  className="font-semibold text-[#F07216] underline"
                  href={LEGAL_SUPPORT_WHATSAPP_URL}
                  dir="ltr"
                  target="_blank"
                  rel="noreferrer"
                >
                  {LEGAL_SUPPORT_WHATSAPP_DISPLAY}
                </a>
                . تفاصيل الحذف في{" "}
                <Link
                  href={LEGAL_PATHS.deleteAccount}
                  className="font-semibold text-[#F07216] underline"
                >
                  صفحة حذف الحساب
                </Link>
                .
              </p>
            </LegalSection>

            <LegalSection title="٧) التحديثات">
              <p>
                قد نحدّث السياسة دي من وقت لآخر. النسخة الأحدث هتظهر على الصفحة
                دي مع تاريخ السريان.
              </p>
            </LegalSection>
          </>
      }
      en={
          <>
            <p>
              This Privacy Policy explains how <strong>Takka</strong> (تكّة)
              collects, uses, and protects personal data. We align our practices
              with the principles of Egypt&apos;s Personal Data Protection Law
              No. 151 of 2020 (PDPL) as we operate the platform.
            </p>
            <p className="text-sm text-[#7A5644]">
              Effective date: {LEGAL_EFFECTIVE_DATE_EN}
            </p>

            <LegalSection title="1) Who we are">
              <p>
                <strong>Takka</strong> is a digital marketplace that connects
                customers with independent home kitchens for homemade food
                orders. Takka does not cook or sell the meals itself; it
                facilitates ordering and communication through the app and
                website.
              </p>
            </LegalSection>

            <LegalSection title="2) Data we collect">
              <p>
                We only collect data needed to run the service. In practice that
                typically includes:
              </p>
              <LegalList
                items={[
                  "Account data: full name, phone number, and email (via our authentication provider, Clerk).",
                  "Saved delivery addresses: district, address line, optional landmarks, and optional map coordinates when you choose to detect or pin a location while adding/confirming an address.",
                  "Order records: items, amounts, status, notes, and related contact details for the order.",
                  "Kitchen profile data (for kitchen owners): kitchen name, description, address, contact phone, logo/cover/dish photos, and related profile media.",
                  "Push notification tokens (FCM) so we can send order and account alerts to your device.",
                  "Uploaded media (dish photos, deposit proofs, and similar) stored on Cloudflare R2.",
                  "Limited technical diagnostics for crash/error monitoring (for example Sentry). We do not sell your data.",
                ]}
              />
              <p>
                <strong>Important:</strong> Takka does not track your location in
                the background. Location is saved only when you use
                detect-location or pin features for a delivery address or kitchen
                pin — not continuous tracking.
              </p>
            </LegalSection>

            <LegalSection title="3) How we use data">
              <LegalList
                items={[
                  "Create and secure your account and manage sessions.",
                  "Show nearby kitchens, fulfill orders, and communicate about them.",
                  "Send necessary push notifications about order and account status.",
                  "Review and approve kitchens/dishes and improve service quality.",
                  "Handle complaints and disputes, and prevent fraud or abuse.",
                  "Comply with applicable legal requirements.",
                ]}
              />
            </LegalSection>

            <LegalSection title="4) Sharing">
              <p>
                We do not sell personal data. We share limited data only when
                needed to operate the service:
              </p>
              <LegalList
                items={[
                  "The home kitchen fulfilling your order (so it can prepare and deliver/hand over the order).",
                  "Core infrastructure providers: Clerk (authentication), Cloudflare R2 (media storage), Firebase Cloud Messaging (push), and the hosting/database providers that run the platform.",
                  "Competent authorities when required by a clear legal obligation.",
                ]}
              />
            </LegalSection>

            <LegalSection title="5) Retention and security">
              <p>
                We keep data while your account is active and for as long as
                needed to provide the service, resolve disputes, or meet legal
                obligations. We apply appropriate technical and organizational
                measures to protect data against unauthorized access.
              </p>
            </LegalSection>

            <LegalSection title="6) Your rights">
              <p>You may request:</p>
              <LegalList
                items={[
                  "Access to your personal data we hold.",
                  "Correction of inaccurate data.",
                  "Deletion of your account and related data (see the Delete Account page).",
                  "Objection to or restriction of certain processing where the law applies.",
                ]}
              />
              <p>
                Contact:{" "}
                <a
                  className="font-semibold text-[#F07216] underline"
                  href={`mailto:${LEGAL_SUPPORT_EMAIL}`}
                  dir="ltr"
                >
                  {LEGAL_SUPPORT_EMAIL}
                </a>{" "}
                or WhatsApp{" "}
                <a
                  className="font-semibold text-[#F07216] underline"
                  href={LEGAL_SUPPORT_WHATSAPP_URL}
                  dir="ltr"
                  target="_blank"
                  rel="noreferrer"
                >
                  {LEGAL_SUPPORT_WHATSAPP_DISPLAY}
                </a>
                . Deletion details are on the{" "}
                <Link
                  href={LEGAL_PATHS.deleteAccount}
                  className="font-semibold text-[#F07216] underline"
                >
                  Delete Account page
                </Link>
                .
              </p>
            </LegalSection>

            <LegalSection title="7) Updates">
              <p>
                We may update this policy from time to time. The latest version
                will appear on this page with the effective date.
              </p>
            </LegalSection>
          </>
      }
    />
  );
}
