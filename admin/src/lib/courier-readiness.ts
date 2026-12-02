import {
  ApprovalStatus,
  CourierDocumentType,
  CourierStatus,
} from "@prisma/client";

import { courierDocumentKeyPrefix } from "./r2-upload";
import { normalizeDocumentFileUrl, parsePrivateObjectKey } from "./private-media-url";

/** Pure rules for courier documents and the "can take the first order" gate. */

/** Uploaded by the courier from the app. LICENSE/VEHICLE are optional extras. */
export const UPLOADABLE_COURIER_DOCUMENT_TYPES: readonly CourierDocumentType[] = [
  CourierDocumentType.NATIONAL_ID_FRONT,
  CourierDocumentType.NATIONAL_ID_BACK,
  CourierDocumentType.SELFIE,
  CourierDocumentType.LICENSE,
  CourierDocumentType.VEHICLE,
];

/** Required before the courier can receive or accept the first order. */
export const REQUIRED_COURIER_DOCUMENT_TYPES: readonly CourierDocumentType[] = [
  CourierDocumentType.NATIONAL_ID_FRONT,
  CourierDocumentType.NATIONAL_ID_BACK,
  CourierDocumentType.SELFIE,
];

export const COURIER_DOCUMENT_LABELS: Record<CourierDocumentType, string> = {
  NATIONAL_ID_FRONT: "البطاقة (الوش)",
  NATIONAL_ID_BACK: "البطاقة (الضهر)",
  SELFIE: "سيلفي مباشر",
  LICENSE: "رخصة",
  VEHICLE: "المركبة",
};

export function parseCourierDocumentType(
  value: unknown,
): CourierDocumentType | null {
  return typeof value === "string" &&
    (UPLOADABLE_COURIER_DOCUMENT_TYPES as readonly string[]).includes(value)
    ? (value as CourierDocumentType)
    : null;
}

type DocRow = {
  documentType: CourierDocumentType;
  verificationStatus: ApprovalStatus;
};

/**
 * Required types that still need an (accepted-by-admin-or-pending) upload.
 * A document the admin rejected counts as missing so the courier re-uploads it.
 */
export function missingRequiredDocuments(
  documents: readonly DocRow[],
): CourierDocumentType[] {
  return REQUIRED_COURIER_DOCUMENT_TYPES.filter(
    (type) =>
      !documents.some(
        (d) =>
          d.documentType === type &&
          d.verificationStatus !== ApprovalStatus.REJECTED,
      ),
  );
}

export type CourierReadiness = {
  canReceiveOrders: boolean;
  missingDocuments: CourierDocumentType[];
  /** Arabic reason when canReceiveOrders is false. */
  blockedReason: string | null;
};

/**
 * Server-side gate for the first order: admin ACCEPTED + ID front/back + live selfie.
 * The orders flow must call this before offering or accepting a job.
 */
export function courierReadiness(input: {
  status: CourierStatus;
  documents: readonly DocRow[];
}): CourierReadiness {
  const missingDocuments = missingRequiredDocuments(input.documents);

  if (input.status !== CourierStatus.ACCEPTED) {
    return {
      canReceiveOrders: false,
      missingDocuments,
      blockedReason:
        input.status === CourierStatus.PENDING
          ? "طلبك لسه قيد المراجعة."
          : "الحساب مش متاح للتوصيل دلوقتي.",
    };
  }
  if (missingDocuments.length > 0) {
    return {
      canReceiveOrders: false,
      missingDocuments,
      blockedReason: "ارفع صورة البطاقة (وش وضهر) والسيلفي المباشر الأول.",
    };
  }
  return { canReceiveOrders: true, missingDocuments, blockedReason: null };
}

/**
 * Returns the stored locator when `fileUrl` is a private key that belongs to
 * this user (under courier-documents/<appUserId>/), else null.
 */
export function ownedCourierDocumentLocator(
  fileUrl: unknown,
  appUserId: string,
): string | null {
  if (typeof fileUrl !== "string") return null;
  const key = parsePrivateObjectKey(fileUrl);
  if (!key || !key.startsWith(courierDocumentKeyPrefix(appUserId))) return null;
  return normalizeDocumentFileUrl(fileUrl);
}
