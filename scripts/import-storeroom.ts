/**
 * Import a storeroom inventory (from scripts/extract-storeroom-pdf.py output).
 *
 *   EQUIPMENT → BookableItem in the storeroom, staff-only (isPublic=false), price 0,
 *               so departments can book it and collect/return via the QR flow.
 *   MATERIAL  → InventoryItem with location = storeroom name (stock record only).
 *
 * Dry run by default. Writes only with --apply. DATABASE_URL is production.
 *
 *   npx tsx --env-file=.env scripts/import-storeroom.ts scripts/data/tower-storeroom.json \
 *     --images scripts/data/tower-storeroom-images [--apply]
 *
 * Safe to re-run: storerooms, items and categories are matched by name and
 * updated rather than duplicated; photos are only uploaded for new records.
 */
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { execFileSync } from "child_process";

type Row = {
  name: string;
  description: string;
  category: string | null;
  unit: string | null;
  quantity: number;
  image: string | null;
  kind: "EQUIPMENT" | "MATERIAL";
};

const args = process.argv.slice(2);
const dataFile = args.find((a) => !a.startsWith("--"));
const apply = args.includes("--apply");
const imagesIdx = args.indexOf("--images");
const imagesDir = imagesIdx >= 0 ? args[imagesIdx + 1] : null;
if (!dataFile) throw new Error("usage: import-storeroom.ts <data.json> [--images <dir>] [--apply]");

const data = JSON.parse(fs.readFileSync(dataFile, "utf-8")) as { storeroom: string; items: Row[] };

const prisma = new PrismaClient({ adapter: new PrismaPg(new Pool({ connectionString: process.env.DATABASE_URL })) });

/** Photos go to the R2 media bucket (see src/lib/storage/media.ts) via wrangler. */
const MEDIA_BUCKET = "flc-fms-media";
const PHOTO_TYPES: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };

/** "Pieces" → "piece", "Boxes" → "box". */
function unitName(unit: string | null) {
  const u = (unit ?? "piece").toLowerCase();
  if (u.endsWith("xes")) return u.slice(0, -2);
  if (u.endsWith("s")) return u.slice(0, -1);
  return u;
}

async function uploadPhoto(row: Row): Promise<string[]> {
  if (!row.image || !imagesDir) return [];
  const file = path.join(imagesDir, row.image);
  if (!fs.existsSync(file)) { console.warn(`  ! missing photo ${file}`); return []; }
  const ext = path.extname(file).toLowerCase();
  const contentType = PHOTO_TYPES[ext];
  if (!contentType) { console.warn(`  ! unsupported photo type ${file}`); return []; }

  const now = new Date();
  const folder = row.kind === "EQUIPMENT" ? "item" : "inventory";
  const key = `${folder}/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${crypto.randomUUID()}.${ext === ".jpeg" ? "jpg" : ext.slice(1)}`;
  execFileSync(
    process.platform === "win32" ? "npx.cmd" : "npx",
    ["wrangler", "r2", "object", "put", `${MEDIA_BUCKET}/${key}`, "--file", file, "--content-type", contentType, "--remote"],
    { stdio: "pipe", shell: process.platform === "win32" },
  );
  return [`/api/media/${key}`];
}

async function main() {
  console.log(`${apply ? "APPLYING" : "DRY RUN"} — ${data.items.length} items → "${data.storeroom}"\n`);

  let storeroom = await prisma.storeroom.findFirst({ where: { name: { equals: data.storeroom, mode: "insensitive" } } });
  if (!storeroom) {
    console.log(`+ storeroom "${data.storeroom}" (no door code yet — set it in Storerooms)`);
    if (apply) {
      storeroom = await prisma.storeroom.create({
        data: { name: data.storeroom, qrToken: crypto.randomBytes(12).toString("base64url") },
      });
    }
  } else {
    console.log(`= storeroom "${storeroom.name}" exists`);
  }

  const counts = { bookableNew: 0, bookableUpd: 0, invNew: 0, invUpd: 0 };

  for (const row of data.items) {
    if (row.kind === "EQUIPMENT") {
      const existing = await prisma.bookableItem.findFirst({ where: { name: { equals: row.name, mode: "insensitive" } } });
      if (existing) {
        counts.bookableUpd++;
        console.log(`= bookable  ${row.name}: assign to storeroom, quantity ${existing.quantity} → ${row.quantity}`);
        if (apply) {
          await prisma.bookableItem.update({
            where: { id: existing.id },
            data: { storeroomId: storeroom!.id, quantity: row.quantity },
          });
        }
      } else {
        counts.bookableNew++;
        console.log(`+ bookable  ${row.name} × ${row.quantity} (staff only, GH₵0)`);
        if (apply) {
          await prisma.bookableItem.create({
            data: {
              name: row.name,
              description: row.description,
              unit: unitName(row.unit),
              quantity: row.quantity,
              pricePerUnit: 0,
              isPublic: false,
              requiresItemBookingTerms: false,
              tags: [row.category ?? "equipment"].map((t) => t.toLowerCase()),
              images: await uploadPhoto(row),
              storeroomId: storeroom!.id,
            },
          });
        }
      }
      continue;
    }

    // MATERIAL → inventory stock record
    const categoryName = row.category ?? "Uncategorised";
    let category = await prisma.inventoryCategory.findFirst({
      where: { name: { equals: categoryName, mode: "insensitive" }, deletedAt: null },
    });
    if (!category && apply) category = await prisma.inventoryCategory.create({ data: { name: categoryName } });

    const existing = await prisma.inventoryItem.findFirst({
      where: { name: { equals: row.name, mode: "insensitive" }, location: data.storeroom },
    });
    if (existing) {
      counts.invUpd++;
      console.log(`= inventory ${row.name}: quantity ${existing.quantity} → ${row.quantity}`);
      if (apply) await prisma.inventoryItem.update({ where: { id: existing.id }, data: { quantity: row.quantity } });
    } else {
      counts.invNew++;
      console.log(`+ inventory ${row.name} × ${row.quantity} ${row.unit ?? ""} [${categoryName}]`);
      if (apply) {
        await prisma.inventoryItem.create({
          data: {
            name: row.name,
            description: row.description,
            categoryId: category?.id,
            quantity: row.quantity,
            location: data.storeroom,
            notes: row.unit ? `Unit: ${row.unit}` : null,
            images: await uploadPhoto(row),
          },
        });
      }
    }
  }

  console.log(
    `\nBookable: ${counts.bookableNew} new, ${counts.bookableUpd} updated · Inventory: ${counts.invNew} new, ${counts.invUpd} updated`,
  );
  if (!apply) console.log("Dry run — nothing written. Re-run with --apply.");
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
