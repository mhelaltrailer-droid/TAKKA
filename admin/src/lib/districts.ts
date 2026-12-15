import { db } from "@/lib/db";
import { serializePolygonRing } from "@/lib/district-polygon";
import { districtSortOrder, sortDistrictRows } from "@/lib/district-order";
import { OBOUR_CITY_NAME, OBOUR_DISTRICTS } from "@/lib/obour-areas";
import { OBOUR_DISTRICT_POLYGONS } from "@/lib/obour-geofence";
import { TtlCache } from "@/lib/ttl-cache";

type DistrictMerge = {
  merged: string;
  legacy: readonly string[];
};

/** Keep join-kitchen / discovery district reads off Neon between traffic spikes. */
const ACTIVE_DISTRICTS_CACHE_KEY = "active";
const ACTIVE_DISTRICTS_TTL_MS = 3 * 60 * 1000;

type ActiveDistrictRow = Awaited<
  ReturnType<typeof fetchActiveObourDistrictRows>
>[number];

const activeDistrictsCache = new TtlCache<ActiveDistrictRow[]>(4);

/** Seed/sync defaults at most once per server process (retry on failure). */
let ensureDefaultsPromise: Promise<void> | null = null;

const DISTRICT_MERGES: readonly DistrictMerge[] = [
  {
    merged: "إسكان الشباب / المستقبل",
    legacy: ["إسكان الشباب", "إسكان المستقبل"],
  },
  {
    merged: "الحرية / المجد",
    legacy: ["الحرية", "حي المجد", "الحرية / حي المجد"],
  },
  {
    merged: "الإسكان العائلي / القومي",
    legacy: ["الإسكان العائلي", "الإسكان القومي"],
  },
  {
    merged: "الكرامة / سكن مصر",
    legacy: ["سكن مصر (العبور الجديدة)", "حي الكرامة"],
  },
];

function normalizeRegionNameForAssert(regionName: string): string {
  const trimmed = regionName.trim();
  for (const { merged, legacy } of DISTRICT_MERGES) {
    if (trimmed === merged || legacy.includes(trimmed)) {
      return merged;
    }
  }
  return trimmed;
}

async function mergeLegacyDistrict({ merged, legacy }: DistrictMerge) {
  const target = await db.region.upsert({
    where: {
      cityName_regionName: {
        cityName: OBOUR_CITY_NAME,
        regionName: merged,
      },
    },
    create: {
      cityName: OBOUR_CITY_NAME,
      regionName: merged,
      isActive: true,
      sortOrder: districtSortOrder(merged),
    },
    update: {
      isActive: true,
      sortOrder: districtSortOrder(merged),
    },
  });

  for (const legacyName of legacy) {
    const oldRegion = await db.region.findUnique({
      where: {
        cityName_regionName: {
          cityName: OBOUR_CITY_NAME,
          regionName: legacyName,
        },
      },
      select: { id: true },
    });

    if (!oldRegion || oldRegion.id === target.id) {
      continue;
    }

    await db.kitchen.updateMany({
      where: { regionId: oldRegion.id },
      data: { regionId: target.id },
    });
    await db.customerAddress.updateMany({
      where: { regionId: oldRegion.id },
      data: { regionId: target.id },
    });
    await db.order.updateMany({
      where: { regionId: oldRegion.id },
      data: { regionId: target.id },
    });
    await db.region.update({
      where: { id: oldRegion.id },
      data: { isActive: false },
    });
  }
}

async function runEnsureDefaultObourDistricts() {
  // Upsert defaults so newly added catalog names appear on existing DBs
  // (runs once per process; a deploy picks up catalog code changes).
  await db.region.createMany({
    data: OBOUR_DISTRICTS.map((regionName) => ({
      cityName: OBOUR_CITY_NAME,
      regionName,
      isActive: true,
      sortOrder: districtSortOrder(regionName),
    })),
    skipDuplicates: true,
  });

  for (const merge of DISTRICT_MERGES) {
    await mergeLegacyDistrict(merge);
  }

  // Seed hardcoded polygons only when a district still has no ring (don't overwrite admin edits).
  for (const polygon of OBOUR_DISTRICT_POLYGONS) {
    const ringJson = serializePolygonRing(
      polygon.ring.map(([lng, lat]) => [lng, lat]),
    );
    if (!ringJson) {
      continue;
    }
    await db.region.updateMany({
      where: {
        cityName: OBOUR_CITY_NAME,
        regionName: polygon.name,
        polygonRingJson: null,
      },
      data: { polygonRingJson: ringJson },
    });
  }

  await syncCatalogSortOrder();
}

export async function ensureDefaultObourDistricts() {
  if (!ensureDefaultsPromise) {
    ensureDefaultsPromise = runEnsureDefaultObourDistricts().catch((error) => {
      ensureDefaultsPromise = null;
      throw error;
    });
  }
  await ensureDefaultsPromise;
}

export function invalidateActiveObourDistrictsCache() {
  activeDistrictsCache.clear();
}

async function fetchActiveObourDistrictRows() {
  const rows = await db.region.findMany({
    where: {
      cityName: OBOUR_CITY_NAME,
      isActive: true,
    },
    orderBy: [{ sortOrder: "asc" }, { regionName: "asc" }],
  });
  return sortDistrictRows(rows);
}

/** Keep seeded districts in natural order without rewriting custom rows. */
async function syncCatalogSortOrder() {
  const rows = await db.region.findMany({
    where: {
      cityName: OBOUR_CITY_NAME,
      regionName: { in: [...OBOUR_DISTRICTS] },
    },
    select: { id: true, regionName: true, sortOrder: true },
  });

  await Promise.all(
    rows
      .filter((row) => row.sortOrder !== districtSortOrder(row.regionName))
      .map((row) =>
        db.region.update({
          where: { id: row.id },
          data: { sortOrder: districtSortOrder(row.regionName) },
        }),
      ),
  );
}

export async function listActiveObourDistricts() {
  const cached = activeDistrictsCache.get(ACTIVE_DISTRICTS_CACHE_KEY);
  if (cached) {
    return cached;
  }

  await ensureDefaultObourDistricts();
  const rows = await fetchActiveObourDistrictRows();
  activeDistrictsCache.set(
    ACTIVE_DISTRICTS_CACHE_KEY,
    rows,
    ACTIVE_DISTRICTS_TTL_MS,
  );
  return rows;
}

export async function listAllObourDistricts() {
  await ensureDefaultObourDistricts();

  const rows = await db.region.findMany({
    where: {
      cityName: OBOUR_CITY_NAME,
    },
    orderBy: [{ sortOrder: "asc" }, { regionName: "asc" }],
    include: {
      _count: {
        select: {
          kitchens: true,
          customerAddresses: true,
        },
      },
    },
  });
  return sortDistrictRows(rows);
}

export async function assertObourLocation(
  cityName: string,
  regionName: string,
): Promise<string | null> {
  if (cityName.trim() !== OBOUR_CITY_NAME) {
    return `المدينة يجب أن تكون ${OBOUR_CITY_NAME}.`;
  }

  const trimmed = normalizeRegionNameForAssert(regionName);
  if (!trimmed) {
    return "اختر حيًا من أحياء مدينة العبور.";
  }

  await ensureDefaultObourDistricts();

  const region = await db.region.findUnique({
    where: {
      cityName_regionName: {
        cityName: OBOUR_CITY_NAME,
        regionName: trimmed,
      },
    },
    select: { isActive: true },
  });

  if (!region || !region.isActive) {
    return "اختر حيًا من أحياء مدينة العبور.";
  }

  return null;
}
