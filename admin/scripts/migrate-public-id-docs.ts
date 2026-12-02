/**
 * Copy existing kitchen verification images (KitchenDocument.fileUrl) from the
 * public R2 bucket into the private bucket, then retarget fileUrl to
 * `r2-private:<key>`. Public objects are NOT deleted.
 *
 * Prerequisites (set in the environment, never commit or print values):
 *   DATABASE_URL
 *   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_URL
 *   R2_PRIVATE_BUCKET
 *   Optional: R2_PRIVATE_ACCESS_KEY_ID, R2_PRIVATE_SECRET_ACCESS_KEY
 * The API token must be allowed to read takka-media and write the private bucket.
 *
 * Usage (from admin/):
 *   npx tsx scripts/migrate-public-id-docs.ts          # dry run (default)
 *   npx tsx scripts/migrate-public-id-docs.ts --apply   # copy + update DB
 *
 * Do not run this against production without a Neon backup. This script never
 * overwrites a private locator or a non-R2 URL, and never deletes source objects.
 */
import { CopyObjectCommand } from "@aws-sdk/client-s3";
import { PrismaClient } from "@prisma/client";

import { getR2PrivateClient, readR2Config, readR2PrivateConfig } from "../src/lib/r2-client";
import { toPrivateLocator } from "../src/lib/private-media-url";
import { objectKeyFromPublicUrl } from "../src/lib/r2-upload";

function hasFlag(name: string): boolean {
  return process.argv.includes(name);
}

async function main() {
  const apply = hasFlag("--apply");
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required.");
  }

  const publicConfig = readR2Config();
  const privateConfig = readR2PrivateConfig();
  const prisma = new PrismaClient();
  const client = getR2PrivateClient();

  try {
    const documents = await prisma.kitchenDocument.findMany({
      select: { id: true, documentType: true, fileUrl: true },
      orderBy: { createdAt: "asc" },
    });

    let copied = 0;
    let updated = 0;
    let skipped = 0;
    let failed = 0;

    for (const document of documents) {
      const key = objectKeyFromPublicUrl(document.fileUrl, publicConfig.publicUrl);
      if (!key) {
        skipped += 1;
        console.log(`skip ${document.id} (${document.documentType}): not a public R2 URL`);
        continue;
      }

      const locator = toPrivateLocator(key);
      if (!apply) {
        console.log(`dry-run ${document.id}: would copy ${key} and set locator`);
        copied += 1;
        updated += 1;
        continue;
      }

      try {
        await client.send(
          new CopyObjectCommand({
            Bucket: privateConfig.bucket,
            Key: key,
            CopySource: `${publicConfig.bucket}/${key}`,
          }),
        );
        copied += 1;

        const result = await prisma.kitchenDocument.updateMany({
          where: { id: document.id, fileUrl: document.fileUrl },
          data: { fileUrl: locator },
        });
        updated += result.count;
        console.log(`ok ${document.id}: copied and retargeted`);
      } catch (error) {
        failed += 1;
        const message = error instanceof Error ? error.message : "unknown error";
        console.error(`fail ${document.id}: ${message}`);
      }
    }

    console.log(
      JSON.stringify({
        mode: apply ? "apply" : "dry-run",
        total: documents.length,
        copied,
        updated,
        skipped,
        failed,
      }),
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
