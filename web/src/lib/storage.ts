import { createReadStream, createWriteStream } from "fs";
import { mkdir, stat, unlink } from "fs/promises";
import path from "path";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { signMediaToken } from "./token";

export function isS3() {
  return process.env.STORAGE_DRIVER === "s3";
}

export function storageRoot() {
  return path.resolve(process.env.STORAGE_LOCAL_DIR || path.join(process.cwd(), "..", "data", "storage"));
}

export function assertKey(key: string) {
  if (!key || key.includes("..") || key.startsWith("/") || key.includes("\\")) {
    throw new Error("Bad storage key");
  }
}

export function localPath(key: string) {
  assertKey(key);
  const root = storageRoot();
  const dest = path.resolve(root, key);
  if (dest !== root && !dest.startsWith(root + path.sep)) throw new Error("Bad storage key");
  return dest;
}

let client: S3Client | null = null;
function s3() {
  if (!client) {
    client = new S3Client({
      region: process.env.S3_REGION || "auto",
      endpoint: process.env.S3_ENDPOINT || undefined,
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== "false",
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID || "",
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || "",
      },
    });
  }
  return client;
}

function bucket() {
  const name = process.env.S3_BUCKET;
  if (!name) throw new Error("S3_BUCKET is not set");
  return name;
}

export async function putStream(key: string, body: Readable) {
  assertKey(key);
  if (isS3()) {
    const chunks: Buffer[] = [];
    for await (const chunk of body) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    await s3().send(new PutObjectCommand({ Bucket: bucket(), Key: key, Body: Buffer.concat(chunks) }));
    return;
  }
  const dest = localPath(key);
  await mkdir(path.dirname(dest), { recursive: true });
  await pipeline(body, createWriteStream(dest));
}

export async function removeKey(key: string | null | undefined) {
  if (!key) return;
  try {
    if (isS3()) {
      await s3().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
      return;
    }
    await unlink(localPath(key));
  } catch {
    /* already gone */
  }
}

export function contentTypeFor(key: string) {
  if (key.endsWith(".mp4")) return "video/mp4";
  if (key.endsWith(".mov")) return "video/quicktime";
  if (key.endsWith(".jpg") || key.endsWith(".jpeg")) return "image/jpeg";
  if (key.endsWith(".png")) return "image/png";
  return "application/octet-stream";
}

export async function signedGet(key: string, ttlSeconds = Number(process.env.MEDIA_URL_TTL || 1200), downloadName?: string) {
  assertKey(key);
  if (isS3()) {
    const command = new GetObjectCommand({
      Bucket: bucket(),
      Key: key,
      ResponseContentType: contentTypeFor(key),
      ResponseContentDisposition: downloadName ? `attachment; filename="${downloadName}"` : undefined,
    });
    return getSignedUrl(s3(), command, { expiresIn: ttlSeconds });
  }
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const sig = await signMediaToken(`${key}.${exp}.${downloadName || ""}`);
  const base = (process.env.MEDIA_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
  const query = new URLSearchParams({ key, exp: String(exp), sig });
  if (downloadName) query.set("download", downloadName);
  return `${base}/api/media?${query}`;
}

export async function signedPut(key: string, contentType: string, ttlSeconds = 7200) {
  assertKey(key);
  if (isS3()) {
    const command = new PutObjectCommand({ Bucket: bucket(), Key: key, ContentType: contentType });
    return getSignedUrl(s3(), command, { expiresIn: ttlSeconds });
  }
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const sig = await signMediaToken(`put.${key}.${exp}`);
  const base = (process.env.MEDIA_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
  const query = new URLSearchParams({ key, exp: String(exp), sig });
  return `${base}/api/worker/blob?${query}`;
}

export async function verifyGet(key: string, exp: number, sig: string, downloadName: string) {
  if (!exp || exp < Math.floor(Date.now() / 1000)) return false;
  const expected = await signMediaToken(`${key}.${exp}.${downloadName}`);
  if (expected.length !== sig.length) return false;
  let out = 0;
  for (let i = 0; i < expected.length; i++) out |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  return out === 0;
}

export async function verifyPut(key: string, exp: number, sig: string) {
  if (!exp || exp < Math.floor(Date.now() / 1000)) return false;
  const expected = await signMediaToken(`put.${key}.${exp}`);
  if (expected.length !== sig.length) return false;
  let out = 0;
  for (let i = 0; i < expected.length; i++) out |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  return out === 0;
}

export function openLocal(key: string, start?: number, end?: number) {
  return createReadStream(localPath(key), start === undefined ? undefined : { start, end });
}

export async function localStat(key: string) {
  return stat(localPath(key));
}
