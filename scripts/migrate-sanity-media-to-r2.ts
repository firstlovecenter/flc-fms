/**
 * Copy every uploaded file still served from cdn.sanity.io into the R2 bucket
 * flc-fms-media, then point the database rows at /api/media/<key>.
 *
 * Dry run by default (lists what it would copy). Writes only with --apply.
 * DATABASE_URL is production. Uploads go through `wrangler r2 object put
 * --remote`, so wrangler must be logged in to The Codeslaw Company account.
 *
 *   npx tsx --env-file=.env scripts/migrate-sanity-media-to-r2.ts [--apply]
 *
 * Safe to re-run: each Sanity URL maps to a fixed R2 key (derived from a hash
 * of the URL), and rows already pointing at /api/media are not selected.
 */
import crypto from "crypto";
import { execFileSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { Client } from "pg";

const BUCKET = "flc-fms-media";
const APPLY = process.argv.includes("--apply");

/** table, column, whether it is a text[] column, and the R2 folder its files go to. */
const COLUMNS = [
  { table: "users", column: "profilePicture", array: false, folder: "profile" },
  { table: "facilities", column: "images", array: true, folder: "facility" },
  { table: "ceremony_venue_configs", column: "images", array: true, folder: "facility" },
  { table: "bookable_items", column: "images", array: true, folder: "item" },
  { table: "bookable_bundles", column: "images", array: true, folder: "bundle" },
  { table: "inventory_items", column: "images", array: true, folder: "inventory" },
  { table: "item_handovers", column: "photos", array: true, folder: "handover" },
  { table: "expenses", column: "receiptUrl", array: false, folder: "receipts" },
  { table: "ceremony_booking_codes", column: "receiptUrl", array: false, folder: "receipts" },
] as const;

/** Must stay in step with MIME_TO_EXT in src/lib/storage/media.ts. */
const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/heic": "heic",
  "image/heif": "heif",
  "application/pdf": "pdf",
};

const isSanityUrl = (url: string) => {
  try {
    return new URL(url).hostname === "cdn.sanity.io";
  } catch {
    return false;
  }
};

/** A UUID-shaped id fixed by the source URL, so re-runs reuse the same key. */
function stableId(url: string): string {
  const h = crypto.createHash("sha256").update(url).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

async function copyToR2(url: string, folder: string, tmpDir: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`download failed: HTTP ${res.status}`);
  const contentType = (res.headers.get("content-type") ?? "").split(";")[0].trim();
  const ext = MIME_TO_EXT[contentType];
  if (!ext) throw new Error(`unsupported content type "${contentType}"`);

  // Sanity serves the original upload date via Last-Modified; fall back to now.
  const when = new Date(res.headers.get("last-modified") ?? Date.now());
  const month = String(when.getUTCMonth() + 1).padStart(2, "0");
  const key = `${folder}/${when.getUTCFullYear()}/${month}/${stableId(url)}.${ext}`;

  const file = path.join(tmpDir, `${stableId(url)}.${ext}`);
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  execFileSync(
    process.platform === "win32" ? "npx.cmd" : "npx",
    ["wrangler", "r2", "object", "put", `${BUCKET}/${key}`, "--file", file, "--content-type", contentType, "--remote"],
    { stdio: "pipe", shell: process.platform === "win32" },
  );
  fs.unlinkSync(file);
  return `/api/media/${key}`;
}

async function main() {
  // Copying takes minutes and Neon drops idle connections, so the database is
  // read with one connection and written with a fresh one afterwards.
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();

  type Row = { id: string; value: string | string[] | null };
  const work: { spec: (typeof COLUMNS)[number]; rows: Row[] }[] = [];
  const unique = new Map<string, string>(); // sanity url -> folder
  for (const spec of COLUMNS) {
    const { rows } = await db.query<Row>(
      `SELECT id, "${spec.column}" AS value FROM "${spec.table}" WHERE "${spec.column}"::text LIKE '%cdn.sanity.io%'`,
    );
    work.push({ spec, rows });
    for (const r of rows) {
      const urls = spec.array ? (r.value as string[]) : [r.value as string];
      for (const u of urls) if (u && isSanityUrl(u) && !unique.has(u)) unique.set(u, spec.folder);
    }
    console.log(`${spec.table}.${spec.column}: ${rows.length} rows`);
  }
  console.log(`\n${unique.size} distinct Sanity files to copy.`);
  await db.end();

  if (!APPLY) {
    console.log("Dry run. Re-run with --apply to copy files and update rows.");
    return;
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "sanity-to-r2-"));
  const mapped = new Map<string, string>();
  const failed: { url: string; error: string }[] = [];
  let n = 0;
  for (const [url, folder] of unique) {
    n++;
    try {
      mapped.set(url, await copyToR2(url, folder, tmpDir));
      console.log(`[${n}/${unique.size}] ok   ${url}`);
    } catch (e) {
      failed.push({ url, error: (e as Error).message });
      console.log(`[${n}/${unique.size}] FAIL ${url}: ${(e as Error).message}`);
    }
  }

  // Rows are only rewritten for files that copied; failed URLs stay on Sanity.
  const writer = new Client({ connectionString: process.env.DATABASE_URL });
  await writer.connect();
  let updated = 0;
  for (const { spec, rows } of work) {
    for (const r of rows) {
      const next = spec.array
        ? (r.value as string[]).map((u) => mapped.get(u) ?? u)
        : mapped.get(r.value as string) ?? r.value;
      if (JSON.stringify(next) === JSON.stringify(r.value)) continue;
      await writer.query(`UPDATE "${spec.table}" SET "${spec.column}" = $1 WHERE id = $2`, [next, r.id]);
      updated++;
    }
  }

  fs.rmSync(tmpDir, { recursive: true, force: true });
  await writer.end();
  console.log(`\nCopied ${mapped.size}/${unique.size} files, updated ${updated} rows.`);
  if (failed.length) {
    console.log(`${failed.length} failed (left on Sanity):`);
    for (const f of failed) console.log(`  ${f.url} — ${f.error}`);
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
