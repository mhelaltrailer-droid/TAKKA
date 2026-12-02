"use client";

import { useEffect, useState } from "react";

import { isPrivateStoredUrl } from "@/lib/private-media-url";

type PrivateDocumentImageProps = {
  storedUrl: string;
  documentId?: string;
  alt: string;
};

export function PrivateDocumentImage({
  storedUrl,
  documentId,
  alt,
}: PrivateDocumentImageProps) {
  const needsPresign = isPrivateStoredUrl(storedUrl);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const viewUrl = needsPresign ? signedUrl : storedUrl;
  const loading = needsPresign && !signedUrl && !error;

  useEffect(() => {
    if (!needsPresign) {
      return;
    }

    let cancelled = false;

    async function load() {
      try {
        const response = await fetch("/api/admin/private-media", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            documentId: documentId || undefined,
            url: storedUrl,
          }),
        });
        const payload = (await response.json().catch(() => null)) as {
          url?: string;
          error?: string;
        } | null;
        if (!response.ok || !payload?.url) {
          throw new Error(payload?.error || "تعذر فتح صورة المستند.");
        }
        if (!cancelled) {
          setSignedUrl(payload.url);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setSignedUrl(null);
          setError(err instanceof Error ? err.message : "تعذر فتح صورة المستند.");
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [documentId, needsPresign, storedUrl]);

  if (loading) {
    return (
      <p className="mt-3 text-sm text-zinc-600">جارٍ تجهيز رابط آمن للصورة...</p>
    );
  }

  if (error || !viewUrl) {
    return (
      <p className="mt-3 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
        {error || "تعذر عرض صورة البطاقة."}
      </p>
    );
  }

  return (
    <div className="mt-4 space-y-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={viewUrl}
        alt={alt}
        className="max-h-80 rounded-2xl border object-contain"
      />
      <a
        href={viewUrl}
        target="_blank"
        rel="noreferrer"
        className="inline-flex text-sm font-medium text-[var(--brand-secondary)] underline"
      >
        فتح الصورة في تبويب جديد
      </a>
      {needsPresign ? (
        <p className="text-xs text-zinc-500">
          الرابط مؤقت ويصلح لمدة 5 دقائق، وللأدمن فقط.
        </p>
      ) : null}
    </div>
  );
}
