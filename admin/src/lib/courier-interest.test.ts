import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  COURIER_INTEREST_COPY,
  courierVehicleOptions,
  submitCourierInterest,
  type CourierInterestStore,
} from "./courier-interest";
import { createMemoryRateLimiter } from "./rate-limit";

const SECRET = "postgres://user:secret-db-password@localhost/takka";

function harness(existing = new Set<string>()) {
  const created: Record<string, unknown>[] = [];
  const store: CourierInterestStore = {
    async existsByPhone(phone) {
      return existing.has(phone);
    },
    async create(data) {
      created.push(data);
      existing.add(data.phone);
    },
  };
  return { created, store };
}

function deps(store: CourierInterestStore, enabled = ["motorcycle", "bicycle"]) {
  return {
    ip: "203.0.113.8",
    store,
    enabledVehicleTypes: enabled,
    ipLimiter: createMemoryRateLimiter({ limit: 5, windowMs: 60_000 }),
    phoneLimiter: createMemoryRateLimiter({ limit: 2, windowMs: 60_000 }),
  };
}

const valid = {
  name: "  محمود   علي ",
  phone: "+20 101 234 5678",
  vehicleType: "motorcycle",
  area: "الحي الثالث",
};

describe("submitCourierInterest", () => {
  it("normalizes name and phone and saves one row", async () => {
    const { created, store } = harness();
    const result = await submitCourierInterest(valid, deps(store));
    assert.deepEqual(result, { ok: true });
    assert.deepEqual(created, [
      {
        name: "محمود علي",
        phone: "01012345678",
        vehicleType: "motorcycle",
        area: "الحي الثالث",
      },
    ]);
  });

  it("stores area as null when empty", async () => {
    const { created, store } = harness();
    await submitCourierInterest({ ...valid, area: "  " }, deps(store));
    assert.equal(created[0]?.area, null);
  });

  it("answers the same success for a duplicate phone and saves nothing", async () => {
    const { created, store } = harness(new Set(["01012345678"]));
    const result = await submitCourierInterest(valid, deps(store));
    assert.deepEqual(result, { ok: true });
    assert.equal(created.length, 0);
  });

  it("rejects an invalid phone", async () => {
    const { created, store } = harness();
    const result = await submitCourierInterest(
      { ...valid, phone: "12345" },
      deps(store),
    );
    assert.deepEqual(result, {
      ok: false,
      status: 400,
      error: COURIER_INTEREST_COPY.phoneInvalid,
    });
    assert.equal(created.length, 0);
  });

  it("rejects a short or too long name", async () => {
    const { store } = harness();
    const short = await submitCourierInterest({ ...valid, name: "م" }, deps(store));
    assert.equal(short.ok, false);
    const long = await submitCourierInterest(
      { ...valid, name: "م".repeat(81) },
      deps(store),
    );
    assert.equal(long.ok, false);
  });

  it("only accepts vehicle types the admin enabled", async () => {
    const { created, store } = harness();
    const car = await submitCourierInterest(
      { ...valid, vehicleType: "car" },
      deps(store),
    );
    assert.equal(car.ok, false);
    const bogus = await submitCourierInterest(
      { ...valid, vehicleType: "rocket" },
      deps(store),
    );
    assert.equal(bogus.ok, false);
    const car2 = await submitCourierInterest(
      { ...valid, vehicleType: "car" },
      deps(store, ["car"]),
    );
    assert.equal(car2.ok, true);
    assert.equal(created.length, 1);
  });

  it("fake-succeeds on the honeypot without saving", async () => {
    const { created, store } = harness();
    const result = await submitCourierInterest(
      { ...valid, companyWebsite: "http://spam.example" },
      deps(store),
    );
    assert.deepEqual(result, { ok: true });
    assert.equal(created.length, 0);
  });

  it("rate limits per phone and per IP", async () => {
    const { store } = harness();
    const d = deps(store);
    assert.equal((await submitCourierInterest(valid, d)).ok, true);
    assert.equal((await submitCourierInterest(valid, d)).ok, true);
    const third = await submitCourierInterest(valid, d);
    assert.equal(third.ok, false);
    assert.equal(!third.ok && third.status, 429);

    const d2 = deps(store);
    for (let i = 0; i < 5; i += 1) {
      await submitCourierInterest(
        { ...valid, phone: `0101234567${i}` },
        d2,
      );
    }
    const blocked = await submitCourierInterest(valid, d2);
    assert.equal(!blocked.ok && blocked.status, 429);
  });

  it("does not catch store errors (the route answers a generic 500)", async () => {
    const store: CourierInterestStore = {
      async existsByPhone() {
        throw new Error(SECRET);
      },
      async create() {},
    };
    await assert.rejects(submitCourierInterest(valid, deps(store)));
  });
});

describe("courierVehicleOptions", () => {
  it("returns labels for enabled known types only", () => {
    assert.deepEqual(courierVehicleOptions(["motorcycle", "bicycle", "x"]), [
      { id: "motorcycle", label: "موتوسيكل" },
      { id: "bicycle", label: "عجلة" },
    ]);
  });
});
