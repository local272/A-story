import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireOwnerApiUser } from "@/lib/auth/guards";
import {
  MAX_PHOTO_BYTES,
  PHOTO_SIZE_ERROR,
  PHOTO_SIGNATURE_BYTES,
  validatePhotoBytes,
} from "@/lib/media/validate";
import { STORY_MEDIA_BUCKET } from "@/lib/story/data";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/** Room for multipart boundaries and headers in the request body. */
const MULTIPART_OVERHEAD_BYTES = 64 * 1024;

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

  // Early size guard only. Content-Length can be missing (chunked body) or
  // wrong, and request.formData() still buffers the body. The file.size check
  // below is the hard limit.
  // Host limit: Vercel rejects function request bodies over 4.5 MB by default.
  // A full 10 MB photo needs the 20 MiB beta option or a direct upload.
  // A self-hosted Node server has no fixed cap on this route.
  const contentLength = Number(request.headers.get("content-length") ?? "");
  if (
    Number.isFinite(contentLength) &&
    contentLength > MAX_PHOTO_BYTES + MULTIPART_OVERHEAD_BYTES
  ) {
    return NextResponse.json(
      { ok: false, error: PHOTO_SIZE_ERROR },
      { status: 413 },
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

  if (file.size > MAX_PHOTO_BYTES) {
    return NextResponse.json(
      { ok: false, error: PHOTO_SIZE_ERROR },
      { status: 400 },
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const check = validatePhotoBytes({
    bytes: new Uint8Array(buffer.subarray(0, PHOTO_SIGNATURE_BYTES)),
    size: file.size,
    declaredType: file.type,
  });

  if (!check.ok) {
    return NextResponse.json({ ok: false, error: check.message }, { status: 400 });
  }

  const objectPath = `${folder}/${Date.now()}-${crypto.randomUUID()}.${check.extension}`;

  const { error: uploadError } = await admin.storage
    .from(STORY_MEDIA_BUCKET)
    .upload(objectPath, buffer, {
      contentType: check.mimeType,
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
