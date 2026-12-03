import type { OrderIssueType } from "@prisma/client";

export const ORDER_ISSUE_OPTIONS: Array<{
  type: OrderIssueType;
  label: string;
}> = [
  { type: "COLD_FOOD", label: "الأكل وصل بارد" },
  { type: "MISSING_ITEM", label: "ناقص صنف" },
  { type: "LATE", label: "اتأخر" },
  { type: "DEPOSIT", label: "مشكلة في العربون" },
  { type: "OTHER", label: "حاجة تانية" },
];

/** «بلّغ تكّة»: reports raised by the kitchen about an order or its customer. */
export const KITCHEN_REPORT_OPTIONS: Array<{
  type: OrderIssueType;
  label: string;
}> = [
  { type: "KITCHEN_SAFETY", label: "مشكلة في سلامة الأكل أو المكونات" },
  { type: "KITCHEN_SUSPECT_ORDER", label: "طلب مشكوك فيه أو عميل مش جاد" },
  { type: "KITCHEN_DELAY", label: "تأخير من العميل أو المندوب" },
  { type: "KITCHEN_OTHER", label: "حاجة تانية" },
];

/** Kitchen-raised types. They must never count against the kitchen. */
export const KITCHEN_REPORT_TYPES: OrderIssueType[] = KITCHEN_REPORT_OPTIONS.map(
  (option) => option.type,
);

const LABELS = new Map<OrderIssueType, string>([
  ...ORDER_ISSUE_OPTIONS.map((o) => [o.type, o.label] as const),
  ...KITCHEN_REPORT_OPTIONS.map(
    (o) => [o.type, `بلاغ من المطبخ: ${o.label}`] as const,
  ),
]);

const CUSTOMER_TYPES = new Set<string>(ORDER_ISSUE_OPTIONS.map((o) => o.type));

export function isKitchenReportType(value: string): value is OrderIssueType {
  return (KITCHEN_REPORT_TYPES as string[]).includes(value);
}

/** Customer-side types only; kitchen report types are rejected here. */
export function isOrderIssueType(value: string): value is OrderIssueType {
  return CUSTOMER_TYPES.has(value);
}

export function orderIssueTypeLabel(type: OrderIssueType | string): string {
  return LABELS.get(type as OrderIssueType) ?? "حاجة تانية";
}
