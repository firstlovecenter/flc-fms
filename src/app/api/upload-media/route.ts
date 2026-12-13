import { getSession } from "@/lib/auth/session";
import { putMedia, type MediaFolder } from "@/lib/storage/media";
import { NextRequest, NextResponse } from "next/server";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ALLOWED_FILE_TYPES = ["application/pdf"];

type MediaType = "facility" | "staff" | "receipt" | "item" | "bundle" | "inventory" | "profile";

const ALLOWED_MEDIA_TYPES: MediaType[] = [
  "facility",
  "staff",
  "receipt",
  "item",
  "bundle",
  "inventory",
  "profile",
];

function getAllowedTypes(mediaType: MediaType): string[] {
  switch (mediaType) {
    case "receipt":
      return [...ALLOWED_IMAGE_TYPES, ...ALLOWED_FILE_TYPES];
    default:
      return ALLOWED_IMAGE_TYPES;
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const mediaType = (formData.get("mediaType") as string) || "facility";

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (!ALLOWED_MEDIA_TYPES.includes(mediaType as MediaType)) {
      return NextResponse.json(
        { error: `Invalid media type. Allowed: ${ALLOWED_MEDIA_TYPES.join(", ")}` },
        { status: 400 }
      );
    }

    const allowedTypes = getAllowedTypes(mediaType as MediaType);
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        {
          error: `Invalid file type for ${mediaType}. Allowed: ${allowedTypes.join(", ")}`,
        },
        { status: 400 }
      );
    }

    const maxSize = file.type.startsWith("application/") ? MAX_FILE_SIZE : MAX_IMAGE_SIZE;
    if (file.size > maxSize) {
      return NextResponse.json(
        { error: `File too large. Max size: ${maxSize / 1024 / 1024}MB` },
        { status: 400 }
      );
    }

    const folder: MediaFolder = mediaType === "receipt" ? "receipts" : (mediaType as MediaFolder);
    const url = await putMedia(folder, file);

    return NextResponse.json({
      success: true,
      url,
      assetId: url,
      originalFilename: file.name,
      mediaType,
      uploadedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Upload failed:', error)
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 })
  }
}
