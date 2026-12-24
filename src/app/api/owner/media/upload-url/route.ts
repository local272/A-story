import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireOwnerMutationGuard } from "@/lib/owner/api-guard";
import {
  MAX_PHOTO_BYTES,
  PHOTO_SIZE_ERROR,
  PHOTO_TYPE_ERROR,
  isPhotoMimeType,
  photoExtensionFor,
} from "@/lib/media/validate";
import { createUploadToken, isMediaFolder } from "@/lib/media/upload-token";
import { recordOwnerActivity } from "@/lib/owner/activity-log";
import { STORY_MEDIA_BUCKET } from "@/lib/story/data";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * Issue one short-lived signed upload URL and one 30-minute HMAC token.
 *
 * The browser uploads the photo bytes straight to Supabase Storage, so the
 * 4.5 MB Vercel request-body limit does not apply. The path is generated here
 * and never comes from the browser. Overwrite is disabled.
 */
export async function POST(request: Request) {
  const guard = await requireOwnerMutationGuard(request, { scope: "media-upload-url" });
  if (!guard.ok) return guard.response;
  const { owner } = guard;

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Supabase storage is not configured." },
      { status: 503 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    folder?: unknown;
    contentType?: unknown;
    size?: unknown;
  } | null;

  const folder = body?.folder;
  const contentType = body?.contentType;
  const size = body?.size;

  if (!isMediaFolder(folder)) {
    return NextResponse.json(
      { ok: false, error: "Invalid photo folder." },
      { status: 400 },
    );
  }

  if (typeof contentType !== "string" || !isPhotoMimeType(contentType)) {
    return NextResponse.json(
      { ok: false, error: PHOTO_TYPE_ERROR },
      { status: 400 },
    );
  }

  if (
    typeof size !== "number" ||
    !Number.isInteger(size) ||
    size <= 0 ||
    size > MAX_PHOTO_BYTES
  ) {
    return NextResponse.json(
      { ok: false, error: PHOTO_SIZE_ERROR },
      { status: 400 },
    );
  }

  // Same shape the token helper checks:
  // <folder>/<13-digit epoch-ms>-<uuid>.<ext>
  const objectPath = `${folder}/${Date.now()}-${crypto.randomUUID()}.${photoExtensionFor(contentType)}`;

  const { data, error } = await admin.storage
    .from(STORY_MEDIA_BUCKET)
    .createSignedUploadUrl(objectPath, { upsert: false });

  if (error || !data?.signedUrl) {
    return NextResponse.json(
      { ok: false, error: "Could not prepare the photo upload." },
      { status: 500 },
    );
  }

  const token = createUploadToken({
    ownerId: owner.id,
    path: objectPath,
    folder,
  });

  if (!token.ok) {
    return NextResponse.json(
      {
        ok: false,
        error:
          token.reason === "missing-secret"
            ? "Upload signing is not configured."
            : "Could not prepare the photo upload.",
      },
      { status: token.reason === "missing-secret" ? 503 : 500 },
    );
  }

  await recordOwnerActivity(admin, {
    ownerId: owner.id,
    ownerEmail: owner.email,
    action: "create",
    area: "media",
    entityType: "upload_url",
    entityId: objectPath,
    summary: `Issued signed upload URL for "${objectPath}".`,
  });

  return NextResponse.json({
    ok: true,
    path: objectPath,
    signedUrl: data.signedUrl,
    token: token.token,
    expiresAt: token.claims.expiresAt,
  });
}
