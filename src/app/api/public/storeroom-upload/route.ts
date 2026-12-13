import { NextRequest, NextResponse } from "next/server";
import { getSanityWriteClient } from "@/lib/sanity/server-client";
import { rateLimit } from "@/lib/redis";
import { verifyHandoverToken } from "@/lib/storeroom";

const MAX_IMAGE_SIZE = 8 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

/**
 * Photo upload for the public storeroom pickup/return form. No login: the
 * caller must hold the short-lived handover token issued by a phone lookup.
 */
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const { allowed } = await rateLimit(`storeroom_upload:${ip}`, 20, 600);
  if (!allowed) return NextResponse.json({ error: "Too many uploads. Please wait a few minutes." }, { status: 429 });

  try {
    const formData = await req.formData();
    const token = formData.get("token");
    const bookingId = formData.get("bookingId");
    const file = formData.get("file");

    const claims = typeof token === "string" ? await verifyHandoverToken(token) : null;
    if (!claims || typeof bookingId !== "string" || !claims.bookingIds.includes(bookingId)) {
      return NextResponse.json({ error: "Your session has expired. Please start again." }, { status: 401 });
    }
    if (!(file instanceof File)) return NextResponse.json({ error: "No photo provided" }, { status: 400 });
    if (!ALLOWED_TYPES.includes(file.type)) return NextResponse.json({ error: "Please upload a JPG, PNG or WebP photo." }, { status: 400 });
    if (file.size > MAX_IMAGE_SIZE) return NextResponse.json({ error: "Photo is too large (max 8MB)." }, { status: 400 });

    const client = getSanityWriteClient();
    if (!client) return NextResponse.json({ error: "Photo uploads are not available right now." }, { status: 500 });

    const asset = await client.assets.upload("image", Buffer.from(await file.arrayBuffer()), {
      filename: file.name || "handover.jpg",
      contentType: file.type,
      label: "storeroom-handover",
      source: { name: "flc-fms", id: `handover-${bookingId}-${Date.now()}` },
    });

    return NextResponse.json({ url: asset.url });
  } catch (error) {
    console.error("[storeroom-upload] failed:", error);
    return NextResponse.json({ error: "Upload failed. Please try again." }, { status: 500 });
  }
}
