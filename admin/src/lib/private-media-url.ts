/**
 * Locators for verification images stored in the private R2 bucket.
 *
 * Database `fileUrl` stores `r2-private:<object-key>` (not a public URL).
 * Mobile/web forms still expect an https value (existing APKs keep only
 * http(s) URLs and treat anything else as "not uploaded"), so API responses
 * and upload replies use a non-resolving https host that we parse back.
 */

export const PRIVATE_MEDIA_SCHEME = "r2-private:";
export const PRIVATE_MEDIA_HOST = "r2-private.takka.local";

const SAFE_OBJECT_KEY =
  /^(?![.])(?!.*(?:\/\.|\.\.))[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)+$/u;

export function isSafeObjectKey(key: string): boolean {
  return key.length > 0 && key.length <= 512 && SAFE_OBJECT_KEY.test(key);
}

export function toPrivateLocator(key: string): string {
  if (!isSafeObjectKey(key)) {
    throw new Error("مفتاح الملف غير صالح.");
  }
  return `${PRIVATE_MEDIA_SCHEME}${key}`;
}

export function toClientPrivateUrl(key: string): string {
  if (!isSafeObjectKey(key)) {
    throw new Error("مفتاح الملف غير صالح.");
  }
  const path = key
    .split("/")
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  return `https://${PRIVATE_MEDIA_HOST}/${path}`;
}

/**
 * Extract a private object key from a stored locator, a client https stand-in,
 * or (for retries) an already-plain safe key. Returns null for public URLs.
 */
export function parsePrivateObjectKey(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith(PRIVATE_MEDIA_SCHEME)) {
    const key = trimmed.slice(PRIVATE_MEDIA_SCHEME.length).replace(/^\/+/u, "");
    return isSafeObjectKey(key) ? key : null;
  }

  try {
    const url = new URL(trimmed);
    if (url.protocol === "https:" && url.hostname.toLowerCase() === PRIVATE_MEDIA_HOST) {
      const key = url.pathname
        .split("/")
        .filter(Boolean)
        .map((segment) => decodeURIComponent(segment))
        .join("/");
      return isSafeObjectKey(key) ? key : null;
    }
  } catch {
    return null;
  }

  return null;
}

export function isPrivateStoredUrl(value: string | null | undefined): boolean {
  return parsePrivateObjectKey(value) != null;
}

/** Persist private uploads as a locator; leave legacy public URLs unchanged. */
export function normalizeDocumentFileUrl(raw: string): string {
  const trimmed = raw.trim();
  const key = parsePrivateObjectKey(trimmed);
  return key ? toPrivateLocator(key) : trimmed;
}

/** Value the existing mobile/web forms can keep (https) without a public object. */
export function toClientDocumentUrl(stored: string): string {
  const key = parsePrivateObjectKey(stored);
  return key ? toClientPrivateUrl(key) : stored;
}
