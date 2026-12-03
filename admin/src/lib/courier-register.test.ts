import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { registerCourier } from "./courier-register";
import { SEKKA_POLICY_DEFAULTS } from "./sekka-policy-rules";

type Profile = Record<string, unknown> & {
  id: string;
  userId: string;
  phoneNumber: string;
  nationalIdHash: string;
  installId: string | null;
  status: string;
  fullName: string;
  completedJobs: number;
  depth: number;
  path: string;
  seedLabel: string | null;
};
type Code = {
  id: string;
  code: string;
  kind: string;
  status: string;
  usedCount: number;
  maxUsesOverride: number | null;
  label: string | null;
  ownerCourierId: string | null;
  note?: string;
};

function makeFakeDb() {
  const profiles: Profile[] = [];
  const codes: Code[] = [];
  const referrals: Array<Record<string, unknown>> = [];
  let seq = 0;
  const db = {
    profiles,
    codes,
    referrals,
    courierProfile: {
      findUnique: async ({ where }: { where: { userId: string } }) =>
        profiles.find((p) => p.userId === where.userId) ?? null,
      findFirst: async ({ where }: { where: Record<string, unknown> }) => {
        if (Array.isArray(where.OR)) {
          return (
            profiles.find((p) =>
              (where.OR as Array<Record<string, unknown>>).some((c) =>
                Object.entries(c).every(([k, v]) => p[k] === v),
              ),
            ) ?? null
          );
        }
        const ids = (where.id as { in: string[] }).in;
        return (
          profiles.find(
            (p) => ids.includes(p.id) && p.installId === where.installId,
          ) ?? null
        );
      },
      count: async ({ where }: { where: { installId: string } }) =>
        profiles.filter((p) => p.installId === where.installId).length,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: `c${(seq += 1)}`,
          completedJobs: 0,
          ...data,
        } as unknown as Profile;
        profiles.push(row);
        return { id: row.id, status: row.status };
      },
    },
    courierReferralCode: {
      findUnique: async ({ where }: { where: { code: string } }) => {
        const row = codes.find((c) => c.code === where.code);
        if (!row) return null;
        const owner = profiles.find((p) => p.id === row.ownerCourierId);
        return { ...row, owner: owner ?? null };
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: string; status: string; usedCount: { lt: number } };
        data: { usedCount: { increment: number } };
      }) => {
        const row = codes.find(
          (c) =>
            c.id === where.id &&
            c.status === where.status &&
            c.usedCount < where.usedCount.lt,
        );
        if (!row) return { count: 0 };
        row.usedCount += data.usedCount.increment;
        return { count: 1 };
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<Code>;
      }) => {
        Object.assign(codes.find((c) => c.id === where.id)!, data);
      },
    },
    courierReferral: {
      count: async ({ where }: { where: { codeId: string } }) =>
        referrals.filter((r) => r.codeId === where.codeId).length,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        referrals.push({ ...data, createdAt: new Date() });
      },
    },
    $transaction: async (fn: (tx: unknown) => unknown) => fn(db),
  };
  return db;
}

const PEPPER = "test-pepper-0123456789";
const policy = {
  ...SEKKA_POLICY_DEFAULTS,
  courierSignupEnabled: true,
  referralDefaultMaxUses: 2,
};

let nid = 0;
function input(over: Record<string, unknown> = {}) {
  nid += 1;
  return {
    userId: `u${nid}`,
    fullName: "أحمد محمد علي",
    phoneNumber: `0100000${String(1000 + nid)}`,
    nationalId: `2980101${String(1000000 + nid)}`,
    vehicleType: "motorcycle",
    installId: `install-${nid}-abcdefgh`,
    referralCode: "SK-AAAAAA",
    ...over,
  };
}

describe("registerCourier", () => {
  let db: ReturnType<typeof makeFakeDb>;
  beforeEach(() => {
    db = makeFakeDb();
    db.codes.push({
      id: "k1",
      code: "SK-AAAAAA",
      kind: "SEED",
      status: "ACTIVE",
      usedCount: 0,
      maxUsesOverride: null,
      label: "مؤسس 1",
      ownerCourierId: null,
    });
  });

  const run = (over?: Record<string, unknown>, p = policy) =>
    registerCourier(db as never, p, PEPPER, input(over));

  it("is closed while the signup flag is off", async () => {
    const result = await run({}, { ...policy, courierSignupEnabled: false });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.code, "SIGNUP_CLOSED");
  });

  it("only accepts vehicle types the admin enabled (defaults: motorcycle + bicycle)", async () => {
    const bike = await run({ vehicleType: "bicycle" });
    assert.equal(bike.ok, true);
    const car = await run({ vehicleType: "car" });
    assert.equal(!car.ok && car.code, "VEHICLE_DISABLED");
    const walking = await run({ vehicleType: "walking" });
    assert.equal(!walking.ok && walking.code, "VEHICLE_DISABLED");
    const unknown = await run({ vehicleType: "boat" });
    assert.equal(!unknown.ok && unknown.code, "INVALID_VEHICLE");
  });

  it("accepts a type once the admin enables it", async () => {
    const result = await run(
      { vehicleType: "car" },
      { ...policy, enabledVehicleTypes: ["motorcycle", "bicycle", "car"] },
    );
    assert.equal(result.ok, true);
  });

  it("fails closed without the hash pepper", async () => {
    const result = await registerCourier(db as never, policy, undefined, input());
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.httpStatus, 503);
  });

  it("requires a code and rejects unknown codes", async () => {
    const missing = await run({ referralCode: undefined });
    assert.equal(!missing.ok && missing.code, "CODE_REQUIRED");
    const bad = await run({ referralCode: "SK-ZZZZZZ" });
    assert.equal(!bad.ok && bad.code, "CODE_INVALID");
  });

  it("registers a seed courier at depth 0 as PENDING and stores only a hash", async () => {
    const result = await run();
    assert.equal(result.ok, true);
    const row = db.profiles[0];
    assert.equal(row.status, "PENDING");
    assert.equal(row.depth, 0);
    assert.equal(row.path, "/");
    assert.equal(row.seedLabel, "مؤسس 1");
    assert.equal(String(row.nationalIdHash).length, 64);
    assert.equal(db.codes[0].usedCount, 1);
    assert.equal(db.referrals.length, 1);
  });

  it("enforces the per-code cap and honours a per-code override", async () => {
    assert.equal((await run()).ok, true);
    assert.equal((await run()).ok, true);
    const third = await run();
    assert.equal(!third.ok && third.code, "CODE_FULL");
    assert.equal(db.codes[0].usedCount, 2);
    db.codes[0].maxUsesOverride = 3;
    assert.equal((await run()).ok, true);
  });

  it("blocks duplicate phone or national ID (same person, new number)", async () => {
    const first = input();
    assert.equal(
      (await registerCourier(db as never, policy, PEPPER, first)).ok,
      true,
    );
    const samePhone = await run({ phoneNumber: first.phoneNumber });
    assert.equal(!samePhone.ok && samePhone.code, "DUPLICATE");
    const sameId = await run({ nationalId: first.nationalId });
    assert.equal(!sameId.ok && sameId.code, "DUPLICATE");
  });

  it("builds the tree below an accepted courier's code and inherits the seed label", async () => {
    await run();
    const seedCourier = db.profiles[0];
    seedCourier.status = "ACCEPTED";
    db.codes.push({
      id: "k2",
      code: "SK-BBBBBB",
      kind: "COURIER",
      status: "ACTIVE",
      usedCount: 0,
      maxUsesOverride: null,
      label: null,
      ownerCourierId: seedCourier.id,
    });
    const child = await run({ referralCode: "SK-BBBBBB" });
    assert.equal(child.ok, true);
    const row = db.profiles[1];
    assert.equal(row.depth, 1);
    assert.equal(row.path, `/${seedCourier.id}/`);
    assert.equal(row.referrerCourierId, seedCourier.id);
    assert.equal(row.seedLabel, "مؤسس 1");
  });

  it("rejects codes whose owner is not accepted yet", async () => {
    await run();
    db.codes.push({
      id: "k2",
      code: "SK-BBBBBB",
      kind: "COURIER",
      status: "ACTIVE",
      usedCount: 0,
      maxUsesOverride: null,
      label: null,
      ownerCourierId: db.profiles[0].id,
    });
    const result = await run({ referralCode: "SK-BBBBBB" });
    assert.equal(!result.ok && result.code, "CODE_INVALID");
  });

  it("blocks self-referral from the same install and flags shared installs", async () => {
    await run({ installId: "shared-install-1" });
    const seedCourier = db.profiles[0];
    seedCourier.status = "ACCEPTED";
    db.codes.push({
      id: "k2",
      code: "SK-BBBBBB",
      kind: "COURIER",
      status: "ACTIVE",
      usedCount: 0,
      maxUsesOverride: null,
      label: null,
      ownerCourierId: seedCourier.id,
    });
    const self = await run({
      referralCode: "SK-BBBBBB",
      installId: "shared-install-1",
    });
    assert.equal(!self.ok && self.code, "SELF_REFERRAL");
    const flagged = await run({ installId: "shared-install-1" });
    assert.equal(flagged.ok && flagged.flagged, true);
  });

  it("freezes a code that gets too many signups in an hour", async () => {
    db.codes[0].maxUsesOverride = 50;
    for (let i = 0; i < SEKKA_POLICY_DEFAULTS.referralMaxSignupsPerHour; i += 1) {
      assert.equal((await run()).ok, true);
    }
    const blocked = await run();
    assert.equal(!blocked.ok && blocked.code, "CODE_FROZEN");
    assert.equal(db.codes[0].status, "FROZEN");
  });
});
