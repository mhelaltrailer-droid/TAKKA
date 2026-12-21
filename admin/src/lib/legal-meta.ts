/** Public Legal Center URLs on the customer app surface. */

export const LEGAL_ORIGIN = "https://takka-app.onrender.com";

export const LEGAL_PATHS = {
  hub: "/legal",
  privacy: "/privacy",
  terms: "/terms",
  deleteAccount: "/delete-account",
} as const;

export const LEGAL_SUPPORT_EMAIL = "takkaapp.eg@gmail.com";
export const LEGAL_SUPPORT_WHATSAPP_DISPLAY = "+20 15 1532 7198";
export const LEGAL_SUPPORT_WHATSAPP_LOCAL = "01515327198";
export const LEGAL_SUPPORT_WHATSAPP_URL = "https://wa.me/201515327198";

export const LEGAL_EFFECTIVE_DATE_AR = "٢١ ديسمبر ٢٠٢٦";
export const LEGAL_EFFECTIVE_DATE_EN = "21 December 2026";

export function legalAbsoluteUrl(path: string) {
  return `${LEGAL_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
}
