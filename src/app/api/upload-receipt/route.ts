import { putMedia } from "@/lib/storage/media";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";

const MAX_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || session.role === "PATRON") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: "Invalid file type. Allowed: JPEG, PNG, WebP, PDF" },
        { status: 400 }
      );
    }

    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: "File too large. Max size: 5MB" }, { status: 400 });
    }

    const url = await putMedia("receipts", file);
    return NextResponse.json({ success: true, url });
  } catch (error) {
    console.error("Receipt upload error:", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
