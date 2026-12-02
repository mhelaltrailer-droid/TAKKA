import {
  type RateLimitDecision,
  type RateLimiter,
  createMemoryRateLimiter,
} from "./rate-limit";

/**
 * In-memory abuse limits for the single Render web instance.
 * A restart clears the buckets. Kept out of the database on purpose
 * so Neon free compute is not used for rate-limit counters.
 *
 * These defaults are not admin-editable yet: that would need an additive
 * settings row and a db push, which this change intentionally avoids.
 */
export const ABUSE_LIMITS = {
  orderCreatePerUser: { limit: 8, windowMs: 10 * 60 * 1000 },
  orderCreatePerIp: { limit: 20, windowMs: 10 * 60 * 1000 },
  maxPendingOrdersPerCustomer: 5,
  orderDuplicateWindowMs: 2 * 60 * 1000,
  chatPerUser: { limit: 20, windowMs: 60 * 1000 },
  chatMaxChars: 2000,
  uploadPerUser: { limit: 30, windowMs: 10 * 60 * 1000 },
  uploadPerIp: { limit: 60, windowMs: 10 * 60 * 1000 },
  quotePerUser: { limit: 40, windowMs: 60 * 1000 },
  discoveryViewPerIp: { limit: 40, windowMs: 60 * 1000 },
  issuePerUser: { limit: 10, windowMs: 60 * 60 * 1000 },
} as const;

export const ABUSE_COPY = {
  rateLimited: "طلبات كتير في وقت قصير. استني شوية وجرّب تاني.",
  pendingLimit:
    "عندك طلبات مفتوحة أكتر من المسموح. استنى المطبخ يرد أو أكمل العربون قبل ما تعمل طلب جديد.",
  messageTooLong: "الرسالة أطول من المسموح.",
} as const;

/** Orders that are still awaiting kitchen action or deposit confirmation. */
export const PENDING_ORDER_STATUSES = [
  "PENDING_KITCHEN_APPROVAL",
  "ACCEPTED_AWAITING_DEPOSIT",
  "DEPOSIT_PROOF_SUBMITTED",
] as const;

export const orderCreateUserLimiter = createMemoryRateLimiter(
  ABUSE_LIMITS.orderCreatePerUser,
);
export const orderCreateIpLimiter = createMemoryRateLimiter(
  ABUSE_LIMITS.orderCreatePerIp,
);
export const chatUserLimiter = createMemoryRateLimiter(ABUSE_LIMITS.chatPerUser);
export const uploadUserLimiter = createMemoryRateLimiter(
  ABUSE_LIMITS.uploadPerUser,
);
export const uploadIpLimiter = createMemoryRateLimiter(ABUSE_LIMITS.uploadPerIp);
export const quoteUserLimiter = createMemoryRateLimiter(
  ABUSE_LIMITS.quotePerUser,
);
export const discoveryViewIpLimiter = createMemoryRateLimiter(
  ABUSE_LIMITS.discoveryViewPerIp,
);
export const issueUserLimiter = createMemoryRateLimiter(
  ABUSE_LIMITS.issuePerUser,
);

export function firstBlocked(
  ...decisions: RateLimitDecision[]
): Extract<RateLimitDecision, { allowed: false }> | null {
  for (const decision of decisions) {
    if (!decision.allowed) {
      return decision;
    }
  }
  return null;
}

export function pendingOrdersExceeded(
  count: number,
  limit: number = ABUSE_LIMITS.maxPendingOrdersPerCustomer,
) {
  return count >= limit;
}

export type RecentOrderRef = {
  orderId: string;
  orderNumber: string;
  status: string;
};

export function createRecentOrderStore(windowMs: number) {
  const rows = new Map<string, { value: RecentOrderRef; expiresAt: number }>();

  return {
    get(key: string, now = Date.now()): RecentOrderRef | null {
      const row = rows.get(key);
      if (!row) {
        return null;
      }
      if (row.expiresAt <= now) {
        rows.delete(key);
        return null;
      }
      return row.value;
    },
    set(key: string, value: RecentOrderRef, now = Date.now()) {
      rows.set(key, { value, expiresAt: now + windowMs });
    },
    reset() {
      rows.clear();
    },
  };
}

export const recentOrders = createRecentOrderStore(
  ABUSE_LIMITS.orderDuplicateWindowMs,
);

export function readIdempotencyKey(
  request: Request,
  body: unknown,
): string | null {
  const header =
    request.headers.get("idempotency-key")?.trim() ||
    request.headers.get("x-idempotency-key")?.trim();
  if (header && header.length <= 128) {
    return header;
  }
  if (body && typeof body === "object" && !Array.isArray(body)) {
    const raw = (body as Record<string, unknown>).clientRequestId;
    const alt = (body as Record<string, unknown>).idempotencyKey;
    const value = typeof raw === "string" ? raw : typeof alt === "string" ? alt : "";
    const trimmed = value.trim();
    if (trimmed && trimmed.length <= 128) {
      return trimmed;
    }
  }
  return null;
}

export function buildOrderFingerprint(input: {
  customerId: string;
  kitchenId: string;
  deliveryType: string;
  customerAddressId?: string | null;
  items: Array<{
    menuItemId: string;
    menuItemSizeId: string | null;
    quantity: number;
  }>;
}) {
  const items = input.items
    .map(
      (item) =>
        `${item.menuItemId}:${item.menuItemSizeId ?? ""}:${item.quantity}`,
    )
    .sort()
    .join(",");
  return [
    input.customerId,
    input.kitchenId,
    input.deliveryType,
    input.customerAddressId ?? "",
    items,
  ].join("|");
}

export function recentOrderKey(customerId: string, idempotencyOrFingerprint: string) {
  return `${customerId}:${idempotencyOrFingerprint}`;
}

/** Shared helper for upload routes that must not edit shared upload libs. */
export function checkUploadRateLimit(options: {
  ipLimiter: RateLimiter;
  userLimiter: RateLimiter;
  ip: string;
  userId?: string | null;
  now?: number;
}): RateLimitDecision {
  const now = options.now ?? Date.now();
  const ipDecision = options.ipLimiter.check(options.ip, now);
  if (!ipDecision.allowed) {
    return ipDecision;
  }
  if (options.userId) {
    return options.userLimiter.check(options.userId, now);
  }
  return ipDecision;
}
