import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  isKitchenReportType,
  isOrderIssueType,
  orderIssueTypeLabel,
} from "./order-issues";

describe("order issue types", () => {
  it("keeps customer and kitchen report types apart", () => {
    assert.equal(isOrderIssueType("COLD_FOOD"), true);
    assert.equal(isOrderIssueType("KITCHEN_SAFETY"), false);
    assert.equal(isKitchenReportType("KITCHEN_SAFETY"), true);
    assert.equal(isKitchenReportType("COLD_FOOD"), false);
    assert.equal(isKitchenReportType("nope"), false);
  });

  it("labels kitchen reports so admin can tell them apart", () => {
    assert.match(orderIssueTypeLabel("KITCHEN_DELAY"), /^بلاغ من المطبخ/);
    assert.equal(orderIssueTypeLabel("LATE"), "اتأخر");
  });
});
