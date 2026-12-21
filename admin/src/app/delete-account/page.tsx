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
  LEGAL_SUPPORT_WHATSAPP_LOCAL,
  LEGAL_SUPPORT_WHATSAPP_URL,
  legalAbsoluteUrl,
} from "@/lib/legal-meta";

export const metadata: Metadata = {
  metadataBase: new URL(LEGAL_ORIGIN),
  title: "حذف الحساب | تكّة",
  description:
    "How to delete your Takka account and associated data. Public page required by Google Play.",
  openGraph: {
    title: "Delete Account | Takka",
    description:
      "In-app and email/WhatsApp steps to delete your Takka account and related data.",
    url: legalAbsoluteUrl(LEGAL_PATHS.deleteAccount),
    siteName: "تكّة",
    locale: "ar_EG",
    type: "website",
  },
};

export default function DeleteAccountPage() {
  return (
    <LegalShell
      active="delete-account"
      titleAr="حذف الحساب والبيانات"
      titleEn="Delete Account & Data"
      ar={
          <>
            <p>
              الصفحة دي عامة ومش محتاجة تسجيل دخول. بتوضّح إزاي تحذف حسابك على{" "}
              <strong>تكّة</strong> والبيانات المرتبطة بيه — متطلب لمتجر Google
              Play.
            </p>
            <p className="text-sm text-[#7A5644]">
              تاريخ السريان: {LEGAL_EFFECTIVE_DATE_AR}
            </p>

            <LegalSection title="١) الحذف من جوه التطبيق أو الموقع">
              <p>لو عندك حساب ومسجّل دخول:</p>
              <LegalList
                items={[
                  "افتح تبويب «حسابي».",
                  "اضغط «حذف حسابي».",
                  "أكّد في نافذة «هل أنت متأكد من حذف حسابك».",
                  "بعد التأكيد، بيتشال حساب تسجيل الدخول والجلسات، ولو عندك مطبخ بيتقفل ويختفي من الاكتشاف.",
                ]}
              />
              <p>
                نفس المسار متاح على موقع تكّة من صفحة{" "}
                <Link href="/account" className="font-semibold text-[#F07216] underline">
                  حسابي
                </Link>{" "}
                بعد تسجيل الدخول.
              </p>
            </LegalSection>

            <LegalSection title="٢) طلب مباشر بالإيميل أو واتساب">
              <p>
                تقدر كمان تبعت طلب حذف من غير ما تفتح التطبيق. ابعت من الإيميل
                أو رقم الهاتف المرتبط بالحساب:
              </p>
              <LegalList
                items={[
                  `البريد: ${LEGAL_SUPPORT_EMAIL}`,
                  `واتساب: ${LEGAL_SUPPORT_WHATSAPP_DISPLAY} (أو ${LEGAL_SUPPORT_WHATSAPP_LOCAL})`,
                  "اكتب في الرسالة: طلب حذف حساب تكّة + الاسم + رقم الهاتف و/أو الإيميل المسجّل.",
                ]}
              />
              <p>
                بنعالج الطلب خلال{" "}
                <strong>٧ أيام عمل</strong> من استلامه والتأكّد من هوية صاحب
                الحساب.
              </p>
              <p>
                <a
                  className="font-semibold text-[#F07216] underline"
                  href={`mailto:${LEGAL_SUPPORT_EMAIL}?subject=${encodeURIComponent("طلب حذف حساب تكّة")}`}
                  dir="ltr"
                >
                  {LEGAL_SUPPORT_EMAIL}
                </a>
                {" · "}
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

            <LegalSection title="٣) إيه اللي بيتشال فورًا">
              <LegalList
                items={[
                  "صلاحية تسجيل الدخول والجلسات النشطة.",
                  "عناوين التوصيل المحفوظة.",
                  "رموز إشعارات الدفع (FCM) المرتبطة بالحساب.",
                  "ظهور المطبخ والأطباق للعامة (لو حساب مطبخ).",
                ]}
              />
            </LegalSection>

            <LegalSection title="٤) إيه اللي ممكن يتفضل بشكل محدود">
              <p>
                سجلات الطلبات المكتملة ممكن تتفضل بشكل{" "}
                <strong>أدنى أو مجهَّل الهوية</strong> عند الحاجة فقط لمنع
                الاحتيال، وتسوية النزاعات، والالتزامات القانونية. مش بنستخدمها
                للتسويق بعد حذف الحساب.
              </p>
            </LegalSection>

            <LegalSection title="٥) ملاحظات">
              <LegalList
                items={[
                  "حسابات الأدمن مش بتتحذف من زرار التطبيق؛ تواصل مع الدعم.",
                  "بعد الحذف مش هتقدر تسترجع نفس الحساب.",
                  "راجع كمان سياسة الخصوصية لمزيد من التفاصيل عن البيانات.",
                ]}
              />
              <p>
                <Link
                  href={LEGAL_PATHS.privacy}
                  className="font-semibold text-[#F07216] underline"
                >
                  سياسة الخصوصية
                </Link>
                {" · "}
                <Link
                  href={LEGAL_PATHS.terms}
                  className="font-semibold text-[#F07216] underline"
                >
                  شروط الاستخدام
                </Link>
              </p>
            </LegalSection>
          </>
      }
      en={
          <>
            <p>
              This public page does not require login. It explains how to delete
              your <strong>Takka</strong> (تكّة) account and associated data —
              required for Google Play.
            </p>
            <p className="text-sm text-[#7A5644]">
              Effective date: {LEGAL_EFFECTIVE_DATE_EN}
            </p>

            <LegalSection title="1) Delete in the app or website">
              <p>If you already have an account and are signed in:</p>
              <LegalList
                items={[
                  "Open the «حسابي» (My Account) tab.",
                  "Tap «حذف حسابي» (Delete my account).",
                  "Confirm in the dialog «هل أنت متأكد من حذف حسابك».",
                  "After confirmation, login access and sessions are removed. If you own a kitchen, it is closed and hidden from discovery.",
                ]}
              />
              <p>
                The same path is available on the Takka website from{" "}
                <Link href="/account" className="font-semibold text-[#F07216] underline">
                  My Account
                </Link>{" "}
                after you sign in.
              </p>
            </LegalSection>

            <LegalSection title="2) Request by email or WhatsApp">
              <p>
                You can also request deletion without opening the app. Message
                us from the email or phone number linked to the account:
              </p>
              <LegalList
                items={[
                  `Email: ${LEGAL_SUPPORT_EMAIL}`,
                  `WhatsApp: ${LEGAL_SUPPORT_WHATSAPP_DISPLAY} (or ${LEGAL_SUPPORT_WHATSAPP_LOCAL})`,
                  "Include: Takka account deletion request + your name + registered phone and/or email.",
                ]}
              />
              <p>
                We process verified requests within{" "}
                <strong>7 business days</strong>.
              </p>
              <p>
                <a
                  className="font-semibold text-[#F07216] underline"
                  href={`mailto:${LEGAL_SUPPORT_EMAIL}?subject=${encodeURIComponent("Takka account deletion request")}`}
                  dir="ltr"
                >
                  {LEGAL_SUPPORT_EMAIL}
                </a>
                {" · "}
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

            <LegalSection title="3) What is erased promptly">
              <LegalList
                items={[
                  "Login access and active sessions.",
                  "Saved delivery addresses.",
                  "Push notification tokens (FCM) tied to the account.",
                  "Public kitchen and dish listings (for kitchen accounts).",
                ]}
              />
            </LegalSection>

            <LegalSection title="4) What may be retained minimally">
              <p>
                Completed order records may be kept in a{" "}
                <strong>minimal or anonymized</strong> form only as needed for
                fraud prevention, dispute resolution, and legal obligations. We
                do not use them for marketing after account deletion.
              </p>
            </LegalSection>

            <LegalSection title="5) Notes">
              <LegalList
                items={[
                  "Admin accounts cannot be deleted from the in-app button; contact support.",
                  "Deletion is permanent; you cannot restore the same account.",
                  "See the Privacy Policy for more detail on personal data.",
                ]}
              />
              <p>
                <Link
                  href={LEGAL_PATHS.privacy}
                  className="font-semibold text-[#F07216] underline"
                >
                  Privacy Policy
                </Link>
                {" · "}
                <Link
                  href={LEGAL_PATHS.terms}
                  className="font-semibold text-[#F07216] underline"
                >
                  Terms of Service
                </Link>
              </p>
            </LegalSection>
          </>
      }
    />
  );
}
