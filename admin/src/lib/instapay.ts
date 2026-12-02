/**
 * InstaPay (IPN) payment-link helpers for kitchen onboarding and settings.
 * Only official ipn.eg receive links are accepted.
 */

export const INSTAPAY_LINK_HELP =
  "انسخ رابط الاستلام من تطبيق إنستاباي: افتح التطبيق ← اختَر استلام أو مشاركة رابط الدفع. الرابط لازم يبدأ بـ https://ipn.eg/S/ — أي رابط من موقع تاني مش هيتقبل.";

export const INSTAPAY_LINK_INVALID =
  "رابط إنستاباي غير صالح. لازم يكون رابط استلام رسمي ويبدأ بـ https://ipn.eg/S/ مثل https://ipn.eg/S/اسمك";

const INSTAPAY_HOSTS = new Set(["ipn.eg", "www.ipn.eg"]);
const INSTAPAY_PATH = /^\/S\/([A-Za-z0-9._~-]+)(\/[A-Za-z0-9._~-]+)*\/?$/i;

export type InstapayLinkParseResult =
  | { ok: true; href: string }
  | { ok: false; error: string };

export function normalizeInstapayLinkInput(
  raw: string | null | undefined,
): string {
  return (raw ?? "").trim();
}

/**
 * Empty is allowed (the kitchen can save a draft or only a handle).
 * A non-empty value must be an official https://ipn.eg/S/… receive link.
 */
export function parseInstapayLink(
  raw: string | null | undefined,
): InstapayLinkParseResult {
  const trimmed = normalizeInstapayLinkInput(raw);
  if (!trimmed) {
    return { ok: true, href: "" };
  }

  let candidate = trimmed;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)) {
    candidate = `https://${candidate.replace(/^\/+/, "")}`;
  }

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return { ok: false, error: INSTAPAY_LINK_INVALID };
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, error: INSTAPAY_LINK_INVALID };
  }

  if (url.username || url.password) {
    return { ok: false, error: INSTAPAY_LINK_INVALID };
  }

  if (url.port && url.port !== "443" && url.port !== "80") {
    return { ok: false, error: INSTAPAY_LINK_INVALID };
  }

  const host = url.hostname.toLowerCase();
  if (!INSTAPAY_HOSTS.has(host)) {
    return { ok: false, error: INSTAPAY_LINK_INVALID };
  }

  if (!INSTAPAY_PATH.test(url.pathname)) {
    return { ok: false, error: INSTAPAY_LINK_INVALID };
  }

  const path = url.pathname.replace(/\/+$/, "").replace(/^\/s\//i, "/S/");
  const query = url.search && url.search.length > 1 ? url.search : "";
  return { ok: true, href: `https://ipn.eg${path}${query}` };
}

export function instapayLinkError(
  raw: string | null | undefined,
): string | null {
  const parsed = parseInstapayLink(raw);
  return parsed.ok ? null : parsed.error;
}
