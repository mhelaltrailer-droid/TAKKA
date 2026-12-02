"use server";

import { ApprovalStatus, AvailabilityStatus, PaymentType, UserRole } from "@prisma/client";
import { clerkClient } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { districtSortOrder } from "@/lib/district-order";
import { assertObourLocation } from "@/lib/districts";
import { KITCHEN_COORDS_REQUIRED } from "@/lib/kitchen-onboarding-copy";
import { isValidLatLng } from "@/lib/maps";
import { OBOUR_CITY_NAME } from "@/lib/obour-areas";
import { parseInstapayLink } from "@/lib/instapay";
import { normalizeDocumentFileUrl } from "@/lib/private-media-url";
import { slugify } from "@/lib/slug";

function getString(formData: FormData, key: string) {
  return formData.get(key)?.toString().trim() ?? "";
}

function getOptionalNumber(formData: FormData, key: string): number | null {
  const raw = getString(formData, key);
  if (!raw) {
    return null;
  }
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

export async function saveKitchenOnboarding(formData: FormData) {
  const user = await requireAuth();

  const kitchenName = getString(formData, "kitchenName");
  const description = getString(formData, "description");
  const phoneNumber = getString(formData, "phoneNumber");
  const cityName = getString(formData, "cityName") || OBOUR_CITY_NAME;
  const regionName = getString(formData, "regionName");
  const addressLine = getString(formData, "addressLine");
  const logoUrl = getString(formData, "logoUrl");
  const coverImageUrl = getString(formData, "coverImageUrl");
  const instapayHandle = getString(formData, "instapayHandle");
  const instapayLinkParsed = parseInstapayLink(getString(formData, "instapayLink"));
  if (!instapayLinkParsed.ok) {
    throw new Error(instapayLinkParsed.error);
  }
  const instapayLink = instapayLinkParsed.href;
  const nationalIdImageUrl = getString(formData, "nationalIdImageUrl");
  const latitude = getOptionalNumber(formData, "latitude");
  const longitude = getOptionalNumber(formData, "longitude");

  if (!kitchenName || !phoneNumber || !cityName || !regionName || !addressLine) {
    throw new Error("يرجى استكمال الحقول الأساسية للمطبخ قبل الحفظ.");
  }

  const locationError = await assertObourLocation(cityName, regionName);
  if (locationError) {
    throw new Error(locationError);
  }

  if (!isValidLatLng(latitude, longitude)) {
    throw new Error(KITCHEN_COORDS_REQUIRED);
  }

  const region = await db.region.upsert({
    where: {
      cityName_regionName: {
        cityName,
        regionName,
      },
    },
    update: {
      isActive: true,
    },
    create: {
      cityName,
      regionName,
      isActive: true,
      sortOrder: districtSortOrder(regionName),
    },
  });

  const baseSlug = slugify(kitchenName);
  const uniqueSlug = `${baseSlug || "kitchen"}-${user.appUserId.slice(-6)}`;

  const kitchen = await db.kitchen.upsert({
    where: {
      ownerUserId: user.appUserId,
    },
    update: {
      kitchenName,
      slug: uniqueSlug,
      description: description || null,
      logoUrl: logoUrl || null,
      coverImageUrl: coverImageUrl || null,
      phoneNumber,
      cityName,
      regionId: region.id,
      addressLine,
      latitude,
      longitude,
      approvalStatus: ApprovalStatus.PENDING,
      rejectionReason: null,
      reviewedAt: null,
      availabilityStatus: AvailabilityStatus.CLOSED,
    },
    create: {
      ownerUserId: user.appUserId,
      kitchenName,
      slug: uniqueSlug,
      description: description || null,
      logoUrl: logoUrl || null,
      coverImageUrl: coverImageUrl || null,
      phoneNumber,
      cityName,
      regionId: region.id,
      addressLine,
      latitude,
      longitude,
      approvalStatus: ApprovalStatus.PENDING,
      rejectionReason: null,
      availabilityStatus: AvailabilityStatus.CLOSED,
    },
  });

  await db.user.update({
    where: {
      id: user.appUserId,
    },
    data: {
      role: UserRole.KITCHEN_OWNER,
    },
  });

  const clerk = await clerkClient();
  await clerk.users.updateUserMetadata(user.userId, {
    publicMetadata: {
      role: "kitchen_owner",
    },
  });

  await db.kitchenPaymentMethod.upsert({
    where: {
      kitchenId: kitchen.id,
    },
    update: {
      paymentType: PaymentType.INSTAPAY,
      accountNumberOrHandle: instapayHandle || null,
      paymentLink: instapayLink || null,
      isActive: true,
    },
    create: {
      kitchenId: kitchen.id,
      paymentType: PaymentType.INSTAPAY,
      accountNumberOrHandle: instapayHandle || null,
      paymentLink: instapayLink || null,
      isActive: true,
    },
  });

  if (nationalIdImageUrl) {
    const existingDocument = await db.kitchenDocument.findFirst({
      where: {
        kitchenId: kitchen.id,
        documentType: "national_id",
      },
      select: {
        id: true,
      },
    });

    if (existingDocument) {
      await db.kitchenDocument.update({
        where: {
          id: existingDocument.id,
        },
        data: {
          fileUrl: normalizeDocumentFileUrl(nationalIdImageUrl),
          verificationStatus: ApprovalStatus.PENDING,
          reviewNotes: null,
        },
      });
    } else {
      await db.kitchenDocument.create({
        data: {
          kitchenId: kitchen.id,
          documentType: "national_id",
          fileUrl: normalizeDocumentFileUrl(nationalIdImageUrl),
          verificationStatus: ApprovalStatus.PENDING,
        },
      });
    }
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/kitchen/onboarding");
  redirect("/dashboard/kitchen/submitted");
}
