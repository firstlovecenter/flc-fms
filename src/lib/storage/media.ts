import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { mkdir, readFile, writeFile } from "fs/promises";
import { dirname, join } from "path";

/**
 * Uploaded files (facility/item images, profile pictures, receipts, storeroom
 * handover photos) live in the R2 bucket bound to the Worker as MEDIA. The
 * bucket is private: files are served through /api/media/<key>, which lets
 * private folders require a staff session.
 *
 * Outside Workers (`next dev`) there is no binding, so files go to .data/media
 * on disk instead. In production a missing binding is a configuration error.
 */

/** Folders whose files only signed-in staff may download. */
const PRIVATE_FOLDERS = new Set(["receipts", "handover"]);

export const MEDIA_FOLDERS = [
  "facility",
  "staff",
  "item",
  "bundle",
  "inventory",
  "profile",
  "receipts",
  "handover",
] as const;
export type MediaFolder = (typeof MEDIA_FOLDERS)[number];

const MEDIA_ROUTE = "/api/media/";
const LOCAL_ROOT = join(process.cwd(), ".data", "media");

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/heic": "heic",
  "image/heif": "heif",
  "application/pdf": "pdf",
};

/** The subset of the Workers R2Bucket API this module uses. */
type R2BucketLike = {
  put(key: string, value: ArrayBuffer, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  get(key: string): Promise<{ body: ReadableStream; httpMetadata?: { contentType?: string } } | null>;
};

function mediaBucket(): R2BucketLike | undefined {
  try {
    return (getCloudflareContext().env as { MEDIA?: R2BucketLike }).MEDIA;
  } catch {
    return undefined;
  }
}

function assertLocalDiskAllowed(): void {
  if (process.env.NODE_ENV === "production") {
    throw new Error("R2 binding MEDIA is not configured");
  }
}

/** Key shape: <folder>/<yyyy>/<mm>/<uuid>.<ext>. */
export function isValidMediaKey(key: string): boolean {
  return /^[a-z]+\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.[a-z]+$/.test(key)
    && MEDIA_FOLDERS.includes(key.split("/")[0] as MediaFolder);
}

export function isPrivateMediaKey(key: string): boolean {
  return PRIVATE_FOLDERS.has(key.split("/")[0]);
}

export function mediaUrl(key: string): string {
  return `${MEDIA_ROUTE}${key}`;
}

/** Only accept URLs our own upload routes produced for the given folder. */
export function isOwnMediaUrl(url: string, folder: MediaFolder): boolean {
  if (!url.startsWith(`${MEDIA_ROUTE}${folder}/`)) return false;
  return isValidMediaKey(url.slice(MEDIA_ROUTE.length));
}

/** Stores the file and returns the URL to save on the record. */
export async function putMedia(folder: MediaFolder, file: File): Promise<string> {
  const ext = MIME_TO_EXT[file.type];
  if (!ext) throw new Error(`Unsupported file type: ${file.type}`);

  const now = new Date();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const key = `${folder}/${now.getUTCFullYear()}/${month}/${crypto.randomUUID()}.${ext}`;
  const body = await file.arrayBuffer();

  const bucket = mediaBucket();
  if (bucket) {
    await bucket.put(key, body, { httpMetadata: { contentType: file.type } });
  } else {
    assertLocalDiskAllowed();
    const path = join(LOCAL_ROOT, key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, Buffer.from(body));
  }
  return mediaUrl(key);
}

/** Returns the file's bytes and content type, or null when it does not exist. */
export async function getMedia(key: string): Promise<{ body: BodyInit; contentType: string } | null> {
  const ext = key.slice(key.lastIndexOf(".") + 1);
  const fallbackType = Object.entries(MIME_TO_EXT).find(([, e]) => e === ext)?.[0] ?? "application/octet-stream";

  const bucket = mediaBucket();
  if (bucket) {
    const object = await bucket.get(key);
    if (!object) return null;
    return { body: object.body, contentType: object.httpMetadata?.contentType ?? fallbackType };
  }
  assertLocalDiskAllowed();
  try {
    return { body: new Uint8Array(await readFile(join(LOCAL_ROOT, key))), contentType: fallbackType };
  } catch {
    return null;
  }
}
