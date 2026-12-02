import { NextResponse } from "next/server";

import { requireAuth } from "@/lib/auth";
import { toCustomerCourierView } from "@/lib/courier-jobs";
import { db } from "@/lib/db";
import { sweepOverdueKitchenOrders } from "@/lib/kitchen-acceptance-sweep";
import { canCustomerSeeKitchenPhone } from "@/lib/kitchen-contact";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireAuth();
    await sweepOverdueKitchenOrders();
    const { id } = await params;

    const order = await db.order.findFirst({
      where: {
        id,
        customerId: user.appUserId,
      },
      include: {
        kitchen: {
          select: {
            id: true,
            kitchenName: true,
            slug: true,
            phoneNumber: true,
          },
        },
        customerAddress: {
          include: {
            region: true,
          },
        },
        items: {
          orderBy: {
            createdAt: "asc",
          },
        },
        depositProofs: {
          orderBy: {
            submittedAt: "desc",
          },
        },
        review: true,
        courierJob: {
          select: {
            status: true,
            deliveryCode: true,
            deliveryFee: true,
            courier: { select: { fullName: true, phoneNumber: true } },
          },
        },
        messages: {
          orderBy: {
            sentAt: "asc",
          },
          include: {
            sender: {
              select: {
                fullName: true,
              },
            },
          },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ error: "الطلب غير موجود." }, { status: 404 });
    }

    const revealPhone = canCustomerSeeKitchenPhone({
      acceptedAt: order.acceptedAt,
      status: order.status,
    });

    const { courierJob, ...orderFields } = order;

    return NextResponse.json({
      order: {
        ...orderFields,
        // «سِكّة» courier: name + phone while the courier holds the order, and the
        // 4-digit delivery code the customer gives at handover.
        courierDelivery: toCustomerCourierView(courierJob, order.status),
        kitchen: {
          id: order.kitchen.id,
          kitchenName: order.kitchen.kitchenName,
          slug: order.kitchen.slug,
          phoneNumber: revealPhone ? order.kitchen.phoneNumber : null,
        },
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "تعذر تحميل تفاصيل الطلب.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
