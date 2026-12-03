import { NextResponse } from "next/server";

import { requireAuth } from "@/lib/auth";
import { toCustomerCourierView } from "@/lib/courier-jobs";
import { db } from "@/lib/db";
import { sweepOverdueKitchenOrders } from "@/lib/kitchen-acceptance-sweep";
import { customerDepositPayment } from "@/lib/deposit-payment";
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
            paymentMethods: {
              where: { isActive: true },
              select: {
                accountName: true,
                accountNumberOrHandle: true,
                paymentLink: true,
                isActive: true,
              },
              take: 1,
            },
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
    const { paymentMethods, ...kitchenFields } = order.kitchen;

    return NextResponse.json({
      order: {
        ...orderFields,
        // «سِكّة» courier: name + phone while the courier holds the order, and the
        // 4-digit delivery code the customer gives at handover.
        courierDelivery: toCustomerCourierView(courierJob, order.status),
        kitchen: {
          id: kitchenFields.id,
          kitchenName: kitchenFields.kitchenName,
          slug: kitchenFields.slug,
          phoneNumber: revealPhone ? kitchenFields.phoneNumber : null,
        },
        // InstaPay details for the deposit; only while the order awaits a deposit.
        depositPayment: customerDepositPayment(
          order.status,
          paymentMethods[0] ?? null,
        ),
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "تعذر تحميل تفاصيل الطلب.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
