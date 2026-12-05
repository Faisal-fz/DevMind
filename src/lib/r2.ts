import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// Presigned upload URLs are only good for a few minutes
const UPLOAD_URL_EXPIRES_SECONDS = 5 * 60;

// DeleteObjects accepts at most 1000 keys per request
const DELETE_BATCH_SIZE = 1000;

let client: S3Client | undefined;

function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

function getBucket(): string {
  return getRequiredEnv("R2_BUCKET_NAME");
}

function getR2Client(): S3Client {
  client ??= new S3Client({
    region: "auto",
    endpoint: `https://${getRequiredEnv("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: getRequiredEnv("R2_ACCESS_KEY_ID"),
      secretAccessKey: getRequiredEnv("R2_SECRET_ACCESS_KEY"),
    },
    // Otherwise the SDK signs a checksum into presigned PUT URLs that the browser's upload can't match
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return client;
}

// The browser must send exactly this Content-Type, since it's part of the signature
export async function createUploadUrl(key: string, contentType: string): Promise<string> {
  const command = new PutObjectCommand({ Bucket: getBucket(), Key: key, ContentType: contentType });
  return getSignedUrl(getR2Client(), command, { expiresIn: UPLOAD_URL_EXPIRES_SECONDS });
}

export interface StoredFileInfo {
  size: number;
  contentType: string;
}

function isNotFound(error: unknown): boolean {
  return error instanceof S3ServiceException && error.$metadata.httpStatusCode === 404;
}

// What R2 actually stored, or null if there's no such object
export async function getFileInfo(key: string): Promise<StoredFileInfo | null> {
  try {
    const head = await getR2Client().send(new HeadObjectCommand({ Bucket: getBucket(), Key: key }));
    return { size: head.ContentLength ?? 0, contentType: head.ContentType ?? "" };
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

export interface StoredFile extends StoredFileInfo {
  body: ReadableStream;
}

export async function getFile(key: string): Promise<StoredFile | null> {
  try {
    const object = await getR2Client().send(new GetObjectCommand({ Bucket: getBucket(), Key: key }));
    if (!object.Body) return null;
    return {
      body: object.Body.transformToWebStream(),
      size: object.ContentLength ?? 0,
      contentType: object.ContentType ?? "application/octet-stream",
    };
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

export async function deleteFile(key: string): Promise<void> {
  await getR2Client().send(new DeleteObjectCommand({ Bucket: getBucket(), Key: key }));
}

export async function deleteFiles(keys: string[]): Promise<void> {
  for (let start = 0; start < keys.length; start += DELETE_BATCH_SIZE) {
    const batch = keys.slice(start, start + DELETE_BATCH_SIZE);
    await getR2Client().send(
      new DeleteObjectsCommand({
        Bucket: getBucket(),
        Delete: { Objects: batch.map((Key) => ({ Key })), Quiet: true },
      }),
    );
  }
}

// Storage cleanup shouldn't fail the request that triggered it, so errors are only logged
export async function deleteFilesQuietly(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  try {
    await (keys.length === 1 ? deleteFile(keys[0]) : deleteFiles(keys));
  } catch (error) {
    console.error("Failed to delete files from R2:", error);
  }
}
