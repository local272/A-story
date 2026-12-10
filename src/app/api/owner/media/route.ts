import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireOwnerApiUser } from "@/lib/auth/guards";
import { STORY_MEDIA_BUCKET } from "@/lib/story/data";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10MB

export async function POST(request: Request) {
  const owner = await requireOwnerApiUser();
  if (!owner) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Supabase storage is not configured." },
      { status: 503 },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid upload." }, { status: 400 });
  }

  const file = formData.get("file");
  const folderRaw = formData.get("folder");
  const folder = folderRaw === "timeline" ? "timeline" : "memories";

  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, error: "No image file provided." }, { status: 400 });
  }

  const ext = ALLOWED_TYPES[file.type];
  if (!ext) {
    return NextResponse.json(
      { ok: false, error: "Only JPG, PNG, WebP, or GIF images are allowed." },
      { status: 400 },
    );
  }

  if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { ok: false, error: "Image must be under 10 MB." },
      { status: 400 },
    );
  }

  const objectPath = `${folder}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadError } = await admin.storage
    .from(STORY_MEDIA_BUCKET)
    .upload(objectPath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json(
      { ok: false, error: "Failed to upload image to storage." },
      { status: 500 },
    );
  }

  const { data: signedData } = await admin.storage
    .from(STORY_MEDIA_BUCKET)
    .createSignedUrl(objectPath, 3600);

  return NextResponse.json({
    ok: true,
    path: objectPath,
    signedUrl: signedData?.signedUrl ?? null,
  });
}

export async function DELETE(request: Request) {
  const owner = await requireOwnerApiUser();
  if (!owner) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Supabase storage is not configured." },
      { status: 503 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    path?: unknown;
  } | null;

  const path = typeof body?.path === "string" ? body.path.trim() : "";
  if (
    !path ||
    path.includes("..") ||
    (!path.startsWith("timeline/") && !path.startsWith("memories/"))
  ) {
    return NextResponse.json({ ok: false, error: "Invalid storage path." }, { status: 400 });
  }

  const { error } = await admin.storage.from(STORY_MEDIA_BUCKET).remove([path]);
  if (error) {
    return NextResponse.json(
      { ok: false, error: "Failed to remove image." },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true });
}
