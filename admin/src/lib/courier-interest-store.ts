import { Prisma } from "@prisma/client";

import { db } from "@/lib/db";

import type { CourierInterestStore } from "./courier-interest";

export const prismaCourierInterestStore: CourierInterestStore = {
  async existsByPhone(phone) {
    const row = await db.courierInterest.findUnique({
      where: { phone },
      select: { id: true },
    });
    return row != null;
  },
  async create(data) {
    try {
      await db.courierInterest.create({ data });
    } catch (error) {
      // Two submits of the same phone raced: the unique index keeps one row.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return;
      }
      throw error;
    }
  },
};
