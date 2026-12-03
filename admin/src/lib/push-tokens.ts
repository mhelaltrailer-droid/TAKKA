import { z } from "zod";

export const MAX_TOKENS_PER_USER = 8;

const registerSchema = z.object({
  token: z.string().trim().min(10).max(4096),
  platform: z.enum(["android", "ios"]).optional(),
});

const unregisterSchema = registerSchema.pick({ token: true });

export function parseRegisterBody(json: unknown) {
  const parsed = registerSchema.safeParse(json);
  if (!parsed.success) {
    return null;
  }
  return {
    token: parsed.data.token,
    platform: parsed.data.platform ?? "android",
  };
}

export function parseUnregisterBody(json: unknown) {
  const parsed = unregisterSchema.safeParse(json);
  return parsed.success ? parsed.data : null;
}

/** Narrow slice of the Prisma delegate so the logic is testable without a DB. */
export type DeviceTokenStore = {
  upsert: (args: {
    where: { token: string };
    create: { userId: string; token: string; platform: string };
    update: { userId: string; platform: string };
  }) => Promise<unknown>;
  findMany: (args: {
    where: { userId: string };
    orderBy: { updatedAt: "desc" };
    skip: number;
    select: { id: true };
  }) => Promise<Array<{ id: string }>>;
  deleteMany: (args: {
    where: { id: { in: string[] } } | { token: string; userId: string };
  }) => Promise<unknown>;
};

/** Upserts the token for the user and trims the oldest beyond the per-user cap. */
export async function registerDeviceToken(
  store: DeviceTokenStore,
  userId: string,
  input: { token: string; platform: string },
) {
  await store.upsert({
    where: { token: input.token },
    create: { userId, token: input.token, platform: input.platform },
    update: { userId, platform: input.platform },
  });
  const extras = await store.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    skip: MAX_TOKENS_PER_USER,
    select: { id: true },
  });
  if (extras.length > 0) {
    await store.deleteMany({
      where: { id: { in: extras.map((row) => row.id) } },
    });
  }
}

export async function unregisterDeviceToken(
  store: DeviceTokenStore,
  userId: string,
  token: string,
) {
  await store.deleteMany({ where: { token, userId } });
}
