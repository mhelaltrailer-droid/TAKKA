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
  title: "شروط الاستخدام | تكّة",
  description:
    "Takka Terms of Service: marketplace role, launch fee policy, and Phase-1 dispute rules.",
  openGraph: {
    title: "Terms of Service | Takka",
    description:
      "Marketplace terms, 0% launch fees with 14-day notice, and Phase-1 dispute rules.",
    url: legalAbsoluteUrl(LEGAL_PATHS.terms),
    siteName: "تكّة",
    locale: "ar_EG",
    type: "website",
  },
};

export default function TermsPage() {
  return (
    <LegalShell
      active="terms"
      titleAr="شروط الاستخدام"
      titleEn="Terms of Service"
      ar={
          <>
            <p>
              باستخدام تطبيق أو موقع <strong>تكّة</strong>، فأنت توافق على
              الشروط دي. لو مش موافق، يُرجى عدم استخدام المنصة.
            </p>
            <p className="text-sm text-[#7A5644]">
              تاريخ السريان: {LEGAL_EFFECTIVE_DATE_AR}
            </p>

            <LegalSection title="١) دور المنصة">
              <p>
                <strong>تكّة</strong> منصة وسيطة (marketplace) بتربط العملاء
                بمطابخ منزلية مستقلة. المطابخ هي المسؤولة عن تحضير الأكل وجودته
                وسلامته وتسعيره وتجهيزه للاستلام أو التوصيل اللي بيتّم عبر
                المطبخ. تكّة مش طرف في عقد البيع بين العميل والمطبخ، إلا في حدود
                تسهيل الطلب والدعم الإداري الموضّح هنا.
              </p>
            </LegalSection>

            <LegalSection title="٢) سياسة الرسوم">
              <p>
                بدون عمولة أو رسوم خدمة خلال فترة الإطلاق، مع إشعار مسبق بـ 14
                يوم على الأقل قبل تطبيق أي رسوم مستقبلاً وظهورها بوضوح قبل تأكيد
                الطلب.
              </p>
            </LegalSection>

            <LegalSection title="٣) معايير المطابخ المنزلية">
              <LegalList
                items={[
                  "الالتزام بمعايير النظافة وسلامة الغذاء المعقولة للأكل البيتي.",
                  "عرض معلومات وأسعار الأطباق بدقة وتحديث التوفّر.",
                  "التحضير في وقت مناسب والتعامل باحترام مع العملاء.",
                  "تنفيذ التوصيل أو الاستلام حسب ما يحدده المطبخ ويُعرض في الطلب.",
                ]}
              />
            </LegalSection>

            <LegalSection title="٤) معايير العملاء">
              <LegalList
                items={[
                  "تقديم عنوان ورقم هاتف صحيحين وقابلين للتواصل.",
                  "استلام الطلب في الوقت المتفق عليه قدر الإمكان.",
                  "التعامل باحترام مع المطبخ وفريق تكّة.",
                  "عدم إساءة استخدام المنصة أو تقديم بلاغات كيدية.",
                ]}
              />
            </LegalSection>

            <LegalSection title="٥) قواعد الشكاوى والنزاعات (المرحلة الأولى)">
              <p>
                الأكل البيتي سلعة سريعة التلف. بما يتوافق مع روح قانون حماية
                المستهلك المصري رقم ١٨١ لسنة ٢٠١٨ بخصوص السلع سريعة التلف،
                الاسترجاع العام مش متاح بعد التسليم إلا في الحالات الواضحة أدناه.
              </p>
              <LegalList
                items={[
                  "نافذة الإبلاغ: خلال ساعتين (٢ ساعة) من وقت التسليم/الاستلام.",
                  "الحالات: صنف غلط، صنف ناقص، تلف واضح، أو اختلاف جوهري كبير عن المعروض.",
                  "لازم ترسل صور واضحة توضّح المشكلة مع رقم الطلب.",
                  "التواصل عبر بريد تكّة أو واتساب الدعم للطلبات اللي اتعملت من جوه التطبيق.",
                ]}
              />
              <p>
                فريق تكّة بيقدّم وساطة إدارية عادلة بين العميل والمطبخ للوصول
                لحل عملي (مثل استبدال، تعويض جزئي متفق عليه، أو توجيه مناسب)
                حسب ظروف كل حالة والأدلة المقدَّمة. تكّة تحتفظ بالحق في تعليق
                أو إيقاف الحسابات المسيئة أو المطابخ غير الملتزمة بالمعايير.
              </p>
              <p>
                الدعم:{" "}
                <a
                  className="font-semibold text-[#F07216] underline"
                  href={`mailto:${LEGAL_SUPPORT_EMAIL}`}
                  dir="ltr"
                >
                  {LEGAL_SUPPORT_EMAIL}
                </a>{" "}
                · واتساب{" "}
                <a
                  className="font-semibold text-[#F07216] underline"
                  href={LEGAL_SUPPORT_WHATSAPP_URL}
                  dir="ltr"
                  target="_blank"
                  rel="noreferrer"
                >
                  {LEGAL_SUPPORT_WHATSAPP_DISPLAY}
                </a>
              </p>
            </LegalSection>

            <LegalSection title="٦) إخلاء المسؤولية">
              <p>
                تكّة بتسهّل الربط والطلب. جودة الأكل والتحضير والتعامل مع الطلب
                مسؤولية المطبخ المستقل. المنصة تُقدَّم «كما هي» في حدود ما يسمح
                به القانون، بدون ضمانات غير منصوص عليها هنا.
              </p>
            </LegalSection>

            <LegalSection title="٧) الخصوصية وحذف الحساب">
              <p>
                استخدامك للمنصة يخضع أيضًا لـ{" "}
                <Link
                  href={LEGAL_PATHS.privacy}
                  className="font-semibold text-[#F07216] underline"
                >
                  سياسة الخصوصية
                </Link>
                . لمعرفة طريقة حذف الحساب، راجع{" "}
                <Link
                  href={LEGAL_PATHS.deleteAccount}
                  className="font-semibold text-[#F07216] underline"
                >
                  صفحة حذف الحساب
                </Link>
                .
              </p>
            </LegalSection>

            <LegalSection title="٨) التعديلات">
              <p>
                قد نعدّل الشروط دي. الاستمرار في استخدام تكّة بعد نشر التعديل
                يعني قبول النسخة المحدَّثة، مع احترام إشعار الرسوم المسبق
                المذكور أعلاه.
              </p>
            </LegalSection>
          </>
      }
      en={
          <>
            <p>
              By using the <strong>Takka</strong> (تكّة) app or website, you
              agree to these Terms. If you do not agree, please do not use the
              platform.
            </p>
            <p className="text-sm text-[#7A5644]">
              Effective date: {LEGAL_EFFECTIVE_DATE_EN}
            </p>

            <LegalSection title="1) Marketplace role">
              <p>
                <strong>Takka</strong> is a marketplace that connects customers
                with independent home kitchens. Kitchens are responsible for
                preparing the food, its quality and safety, pricing, and
                kitchen-handled delivery or pickup. Takka is not the seller of
                the meal; it facilitates ordering and administrative support as
                described here.
              </p>
            </LegalSection>

            <LegalSection title="2) Fee policy">
              <p>
                0% platform commission and 0% service fee during the launch
                period, with at least 14 days&apos; advance notice before any
                future fees are introduced and clear display before order
                confirmation.
              </p>
            </LegalSection>

            <LegalSection title="3) Home kitchen standards">
              <LegalList
                items={[
                  "Follow reasonable hygiene and food-safety standards for homemade food.",
                  "Keep dish information and pricing accurate and availability up to date.",
                  "Prepare orders in a timely manner and treat customers respectfully.",
                  "Handle delivery or pickup as stated for the order and kitchen setup.",
                ]}
              />
            </LegalSection>

            <LegalSection title="4) Customer standards">
              <LegalList
                items={[
                  "Provide an accurate address and reachable phone number.",
                  "Be available to receive the order at the agreed time when possible.",
                  "Treat kitchens and Takka support respectfully.",
                  "Do not abuse the platform or file bad-faith complaints.",
                ]}
              />
            </LegalSection>

            <LegalSection title="5) Phase-1 dispute & complaint rules">
              <p>
                Homemade food is perishable. Consistent with the spirit of
                Egyptian Consumer Protection Law No. 181 of 2018 regarding
                perishable goods, a general return after delivery is not
                available except in the clear cases below.
              </p>
              <LegalList
                items={[
                  "Reporting window: within two (2) hours after delivery/pickup.",
                  "Covered issues: wrong item, missing item, clearly spoiled food, or a significant mismatch versus what was listed.",
                  "You must send clear photos that show the problem, plus the order number.",
                  "Contact Takka support by email or WhatsApp for in-app orders.",
                ]}
              />
              <p>
                Takka support provides fair administrative mediation between the
                customer and the home kitchen to reach a practical outcome (for
                example replacement, an agreed partial remedy, or appropriate
                guidance) based on the facts and evidence. Takka may suspend or
                disable abusive accounts or non-compliant kitchens.
              </p>
              <p>
                Support:{" "}
                <a
                  className="font-semibold text-[#F07216] underline"
                  href={`mailto:${LEGAL_SUPPORT_EMAIL}`}
                  dir="ltr"
                >
                  {LEGAL_SUPPORT_EMAIL}
                </a>{" "}
                · WhatsApp{" "}
                <a
                  className="font-semibold text-[#F07216] underline"
                  href={LEGAL_SUPPORT_WHATSAPP_URL}
                  dir="ltr"
                  target="_blank"
                  rel="noreferrer"
                >
                  {LEGAL_SUPPORT_WHATSAPP_DISPLAY}
                </a>
              </p>
            </LegalSection>

            <LegalSection title="6) Disclaimer">
              <p>
                Takka facilitates discovery and ordering. Food quality,
                preparation, and order handling are the independent
                kitchen&apos;s responsibility. The platform is provided
                &quot;as is&quot; to the extent permitted by law, without
                warranties beyond what is stated here.
              </p>
            </LegalSection>

            <LegalSection title="7) Privacy and account deletion">
              <p>
                Your use is also governed by our{" "}
                <Link
                  href={LEGAL_PATHS.privacy}
                  className="font-semibold text-[#F07216] underline"
                >
                  Privacy Policy
                </Link>
                . For account deletion steps, see the{" "}
                <Link
                  href={LEGAL_PATHS.deleteAccount}
                  className="font-semibold text-[#F07216] underline"
                >
                  Delete Account page
                </Link>
                .
              </p>
            </LegalSection>

            <LegalSection title="8) Changes">
              <p>
                We may update these Terms. Continued use of Takka after an
                update means you accept the revised Terms, subject to the fee
                notice rule above.
              </p>
            </LegalSection>
          </>
      }
    />
  );
}
