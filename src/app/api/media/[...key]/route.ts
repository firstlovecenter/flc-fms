import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { getMedia, isPrivateMediaKey, isValidMediaKey } from "@/lib/storage/media";

/**
 * Serves uploaded files from R2. Public folders (facility, item, profile, …)
 * are open to anyone, as the Sanity CDN URLs were; receipts and storeroom
 * handover photos need a staff session.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ key: string[] }> }) {
  const key = (await params).key.join("/");
  if (!isValidMediaKey(key)) return new NextResponse("Not found", { status: 404 });

  const isPrivate = isPrivateMediaKey(key);
  if (isPrivate) {
    const session = await getSession();
    if (!session || session.role === "PATRON") return new NextResponse("Not found", { status: 404 });
  }

  const media = await getMedia(key);
  if (!media) return new NextResponse("Not found", { status: 404 });

  // Keys are random and never overwritten, so the bytes behind a URL never change.
  return new NextResponse(media.body, {
    headers: {
      "Content-Type": media.contentType,
      "Cache-Control": isPrivate ? "private, max-age=31536000, immutable" : "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
    },
  });
}
