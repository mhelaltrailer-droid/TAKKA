import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FlashOfferStatus, Prisma } from "@prisma/client";

import {
  selectDealFromOffers,
  type DealPriceParams,
  type LoadedFlashOffer,
} from "./deals";

function money(value: string) {
  return new Prisma.Decimal(value);
}

function params(
  overrides: Partial<DealPriceParams> = {},
): DealPriceParams {
  return {
    kitchenId: "kit-1",
    menuItemId: "item-1",
    quantity: 2,
    regularUnitPrice: money("50.00"),
    isDishOfTheDay: false,
    dishOfTheDayPrice: null,
    dishOfTheDayQty: null,
    ...overrides,
  };
}

function offer(
  overrides: Partial<LoadedFlashOffer> = {},
): LoadedFlashOffer {
  return {
    id: "flash-1",
    kitchenId: "kit-1",
    menuItemId: "item-1",
    offerPrice: money("35.00"),
    quantityLeft: 5,
    status: FlashOfferStatus.ACTIVE,
    endsAt: new Date("2026-12-03T18:00:00.000Z"),
    ...overrides,
  };
}

const now = new Date("2026-12-03T12:00:00.000Z");

describe("selectDealFromOffers", () => {
  it("prefers a flash offer that still has enough quantity", () => {
    const selected = selectDealFromOffers(params(), [offer()], now);
    assert.equal(selected.dealType, "flash");
    assert.equal(selected.flashOfferId, "flash-1");
    assert.equal(selected.flashQuantityLeft, 5);
    assert.equal(selected.unitPrice.toFixed(2), "35.00");
  });

  it("falls back to dish of the day when flash stock is too low", () => {
    const selected = selectDealFromOffers(
      params({
        isDishOfTheDay: true,
        dishOfTheDayPrice: money("40.00"),
        dishOfTheDayQty: 3,
      }),
      [offer({ quantityLeft: 1 })],
      now,
    );
    assert.equal(selected.dealType, "dish_of_the_day");
    assert.equal(selected.flashOfferId, null);
    assert.equal(selected.unitPrice.toFixed(2), "40.00");
  });

  it("uses the regular price when no deal applies", () => {
    const selected = selectDealFromOffers(
      params(),
      [
        offer({
          status: FlashOfferStatus.ENDED,
        }),
        offer({
          id: "flash-expired",
          status: FlashOfferStatus.ACTIVE,
          endsAt: new Date("2026-12-03T11:00:00.000Z"),
        }),
        offer({
          id: "flash-other-item",
          menuItemId: "item-2",
        }),
      ],
      now,
    );
    assert.equal(selected.dealType, null);
    assert.equal(selected.flashOfferId, null);
    assert.equal(selected.unitPrice.toFixed(2), "50.00");
  });

  it("is synchronous and does not grow work with extra leftover offers", () => {
    const offers = Array.from({ length: 8 }, (_, index) =>
      offer({
        id: `other-${index}`,
        menuItemId: `other-${index}`,
      }),
    );
    offers.push(offer({ id: "flash-match", offerPrice: money("32.50") }));
    const selected = selectDealFromOffers(params(), offers, now);
    assert.equal(selected.flashOfferId, "flash-match");
    assert.equal(selected.unitPrice.toFixed(2), "32.50");
  });
});
