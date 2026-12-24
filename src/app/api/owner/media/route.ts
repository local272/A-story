import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireOwnerMutationGuard } from "@/lib/owner/api-guard";
import {
  MAX_PHOTO_BYTES,
  PHOTO_SIZE_ERROR,
  PHOTO_SIGNATURE_BYTES,
  validatePhotoBytes,
} from "@/lib/media/validate";
import { recordOwnerActivity } from "@/lib/owner/activity-log";
import { STORY_MEDIA_BUCKET } from "@/lib/story/data";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/** Room for multipart boundaries and headers in the request body. */
const MULTIPART_OVERHEAD_BYTES = 64 * 1024;

export async function POST(request: Request) {
  const guard = await requireOwnerMutationGuard(request, { scope: "media-upload" });
  if (!guard.ok) return guard.response;
  const { owner } = guard;

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Supabase storage is not configured." },
      { status: 503 },
    );
  }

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

  await recordOwnerActivity(admin, {
    ownerId: owner.id,
    ownerEmail: owner.email,
    action: "create",
    area: "media",
    entityType: "storage_object",
    entityId: objectPath,
    summary: `Uploaded photo "${objectPath}".`,
  });

  return NextResponse.json({
    ok: true,
    path: objectPath,
    signedUrl: signedData?.signedUrl ?? null,
  });
}

/**
 * Legacy direct DELETE endpoint retired.
 * All deletions must go through `/api/owner/media/library` (unused assets)
 * or `/api/owner/media/cleanup` (signed unconfirmed uploads), both of which
 * enforce shared-media reference checks and strict path validation.
 */
export async function DELETE(request: Request) {
  const guard = await requireOwnerMutationGuard(request, { scope: "media-delete" });
  if (!guard.ok) return guard.response;
  const { owner } = guard;

  return NextResponse.json(
    {
      ok: false,
      error:
        "This legacy media deletion endpoint has been retired. Use /api/owner/media/library or /api/owner/media/cleanup.",
    },
    { status: 410 },
  );
}
