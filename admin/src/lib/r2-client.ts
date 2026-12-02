import {
  HeadObjectCommand,
  PutObjectCommand,
  GetObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { toClientPrivateUrl } from "./private-media-url";
import { publicObjectUrl } from "./r2-upload";

export type R2Config = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  publicUrl: string;
};

export type R2PrivateConfig = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
};

export type R2ObjectAccess = "public" | "private";

const MISSING_CONFIG_MESSAGE = "إعدادات تخزين الصور غير مكتملة.";
const MISSING_PRIVATE_CONFIG_MESSAGE =
  "إعدادات التخزين الخاص للمستندات غير مكتملة.";

const clients = new Map<string, S3Client>();

function requiredEnv(name: string): string {
  return process.env[name]?.trim() ?? "";
}

export function readR2Config(): R2Config {
  const accountId = requiredEnv("R2_ACCOUNT_ID");
  const accessKeyId = requiredEnv("R2_ACCESS_KEY_ID");
  const secretAccessKey = requiredEnv("R2_SECRET_ACCESS_KEY");
  const bucket = requiredEnv("R2_BUCKET");
  const publicUrl = requiredEnv("R2_PUBLIC_URL").replace(/\/+$/u, "");

  if (!accountId || !accessKeyId || !secretAccessKey || !bucket || !publicUrl) {
    throw new Error(MISSING_CONFIG_MESSAGE);
  }

  return { accountId, accessKeyId, secretAccessKey, bucket, publicUrl };
}

export function readR2PrivateConfig(): R2PrivateConfig {
  const accountId = requiredEnv("R2_ACCOUNT_ID");
  const accessKeyId =
    requiredEnv("R2_PRIVATE_ACCESS_KEY_ID") || requiredEnv("R2_ACCESS_KEY_ID");
  const secretAccessKey =
    requiredEnv("R2_PRIVATE_SECRET_ACCESS_KEY") ||
    requiredEnv("R2_SECRET_ACCESS_KEY");
  const bucket = requiredEnv("R2_PRIVATE_BUCKET");

  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    throw new Error(MISSING_PRIVATE_CONFIG_MESSAGE);
  }

  return { accountId, accessKeyId, secretAccessKey, bucket };
}

function makeClient(params: {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
}): S3Client {
  const cacheKey = `${params.accountId}:${params.accessKeyId}`;
  const existing = clients.get(cacheKey);
  if (existing) {
    return existing;
  }

  const client = new S3Client({
    region: "auto",
    endpoint: `https://${params.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: params.accessKeyId,
      secretAccessKey: params.secretAccessKey,
    },
    // AWS SDK v3 adds default CRC32 checksums that R2 presigned browser PUTs
    // cannot send. Only sign a checksum when the caller asked for one.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  clients.set(cacheKey, client);
  return client;
}

export function getR2Client(): S3Client {
  return makeClient(readR2Config());
}

export function getR2PrivateClient(): S3Client {
  return makeClient(readR2PrivateConfig());
}

export function resetR2ClientForTests() {
  clients.clear();
}

export function r2PublicUrlForKey(key: string): string {
  return publicObjectUrl(readR2Config().publicUrl, key);
}

export const PRIVATE_GET_EXPIRES_SECONDS = 5 * 60;

function resolveTarget(access: R2ObjectAccess | undefined): {
  client: S3Client;
  bucket: string;
  storedUrl: (key: string) => string;
} {
  if (access === "private") {
    const config = readR2PrivateConfig();
    return {
      client: makeClient(config),
      bucket: config.bucket,
      storedUrl: toClientPrivateUrl,
    };
  }

  const config = readR2Config();
  return {
    client: makeClient(config),
    bucket: config.bucket,
    storedUrl: (key) => publicObjectUrl(config.publicUrl, key),
  };
}

export async function presignPut(params: {
  key: string;
  contentType: string;
  contentLength: number;
  access?: R2ObjectAccess;
}): Promise<{ uploadUrl: string; url: string; headers: Record<string, string> }> {
  const target = resolveTarget(params.access);
  const command = new PutObjectCommand({
    Bucket: target.bucket,
    Key: params.key,
    ContentType: params.contentType,
    ContentLength: params.contentLength,
  });

  const uploadUrl = await getSignedUrl(target.client, command, {
    expiresIn: 10 * 60,
    // Content-Type is otherwise omitted from the signature, so R2 would store
    // the object without the image type the browser sends.
    signableHeaders: new Set(["content-type"]),
  });

  return {
    uploadUrl,
    url: target.storedUrl(params.key),
    headers: {
      "Content-Type": params.contentType,
    },
  };
}

export async function presignGet(params: {
  key: string;
  expiresIn?: number;
}): Promise<{ url: string; expiresIn: number }> {
  const config = readR2PrivateConfig();
  const expiresIn = params.expiresIn ?? PRIVATE_GET_EXPIRES_SECONDS;
  const command = new GetObjectCommand({
    Bucket: config.bucket,
    Key: params.key,
  });

  const url = await getSignedUrl(makeClient(config), command, { expiresIn });
  return { url, expiresIn };
}

export async function putR2Object(params: {
  key: string;
  body: Buffer;
  contentType: string;
  access?: R2ObjectAccess;
}): Promise<{ url: string }> {
  const target = resolveTarget(params.access);
  await target.client.send(
    new PutObjectCommand({
      Bucket: target.bucket,
      Key: params.key,
      Body: params.body,
      ContentType: params.contentType,
      ContentLength: params.body.byteLength,
    }),
  );

  return { url: target.storedUrl(params.key) };
}

export async function r2ObjectExists(
  key: string,
  access: R2ObjectAccess = "public",
): Promise<boolean> {
  const target = resolveTarget(access);
  try {
    await target.client.send(
      new HeadObjectCommand({
        Bucket: target.bucket,
        Key: key,
      }),
    );
    return true;
  } catch (error) {
    if (isMissingObject(error)) {
      return false;
    }
    throw error;
  }
}

function isMissingObject(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }

  const name = "name" in error ? String(error.name) : "";
  const metadata =
    "$metadata" in error && error.$metadata && typeof error.$metadata === "object"
      ? error.$metadata
      : null;
  const status =
    metadata && "httpStatusCode" in metadata
      ? Number(metadata.httpStatusCode)
      : 0;

  return name === "NotFound" || name === "NoSuchKey" || status === 404;
}
