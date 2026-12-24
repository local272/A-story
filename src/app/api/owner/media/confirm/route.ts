import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { requireOwnerMutationGuard } from "@/lib/owner/api-guard";
import { isMediaPathInUse } from "@/lib/media/path-usage";
import {
  MAX_PHOTO_BYTES,
  PHOTO_EMPTY_ERROR,
  PHOTO_SIGNATURE_ERROR,
  PHOTO_SIGNATURE_BYTES,
  PHOTO_SIZE_ERROR,
  detectPhotoMimeType,
  photoExtensionFor,
} from "@/lib/media/validate";
import { verifyUploadToken } from "@/lib/media/upload-token";
import { recordOwnerActivity } from "@/lib/owner/activity-log";
import { STORY_MEDIA_BUCKET } from "@/lib/story/data";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const PATH_MISMATCH_ERROR =
  "The uploaded photo does not match its file type.";
const NOT_FOUND_ERROR = "The uploaded photo was not found.";
const EXPIRED_ERROR = "This upload link expired. Pick the photo again.";
const RETRY_ERROR =
  "The photo could not be checked right now. Try again in a moment.";

/** Read an HTTP status from a storage error without trusting its shape. */
function storageStatus(error: unknown): number | null {
  if (!error || typeof error !== "object") return null;
  const record = error as { status?: unknown; statusCode?: unknown };
  const raw = record.status ?? record.statusCode;
  const value = typeof raw === "string" ? Number(raw) : raw;
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** A missing object is the only storage error that is not retryable. */
function isMissingObjectError(error: unknown): boolean {
  if (storageStatus(error) === 404) return true;
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: unknown }).code;
  return code === "NoSuchKey" || code === "NotFound";
}

/**
 * Remove a file that failed confirmation, but only when no saved row uses it.
 */
async function discardUnconfirmed(admin: SupabaseClient, path: string) {
  if (await isMediaPathInUse(admin, path)) return;
  await admin.storage.from(STORY_MEDIA_BUCKET).remove([path]);
}

/**
 * Confirm the exact object named by the owner's upload token.
 *
 * The path comes from the signed token, never from the request body. The real
 * stored bytes are downloaded and checked against the 10 MB limit, the photo
 * signature and the file extension before the photo is accepted.
 */
export async function POST(request: Request) {
  const guard = await requireOwnerMutationGuard(request, { scope: "media-confirm" });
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
    token?: unknown;
  } | null;

  const verified = verifyUploadToken(body?.token, owner.id);
  if (!verified.ok) {
    if (verified.reason === "missing-secret") {
      return NextResponse.json(
        { ok: false, error: "Upload signing is not configured." },
        { status: 503 },
      );
    }
    if (verified.reason === "expired") {
      return NextResponse.json({ ok: false, error: EXPIRED_ERROR }, { status: 400 });
    }
    return NextResponse.json(
      { ok: false, error: "Upload authorization is invalid." },
      { status: 400 },
    );
  }

  const { path } = verified.claims;

  const info = await admin.storage.from(STORY_MEDIA_BUCKET).info(path);

  if (info.error) {
    // Only a definite 404 means the object is missing. Any other storage error
    // is temporary: keep the object and let the client retry.
    if (isMissingObjectError(info.error)) {
      return NextResponse.json(
        { ok: false, error: NOT_FOUND_ERROR },
        { status: 404 },
      );
    }
    return NextResponse.json({ ok: false, error: RETRY_ERROR }, { status: 503 });
  }

  if (!info.data) {
    return NextResponse.json({ ok: false, error: RETRY_ERROR }, { status: 503 });
  }

  const storedSize = info.data.size;
  if (typeof storedSize !== "number" || !Number.isFinite(storedSize)) {
    return NextResponse.json({ ok: false, error: RETRY_ERROR }, { status: 503 });
  }

  // Over-limit objects are rejected without a download. Nothing is removed
  // here, because the bytes were not inspected.
  if (storedSize > MAX_PHOTO_BYTES) {
    return NextResponse.json(
      { ok: false, error: PHOTO_SIZE_ERROR },
      { status: 400 },
    );
  }

  const storedContentType = info.data.contentType;
  const { data: blob, error: downloadError } = await admin.storage
    .from(STORY_MEDIA_BUCKET)
    .download(path, {}, { cache: "no-store" });

  // Never delete after a failed download. The bytes were not inspected yet.
  if (downloadError || !blob) {
    return NextResponse.json({ ok: false, error: RETRY_ERROR }, { status: 503 });
  }

  // A partial or inconsistent download is a temporary fault, not bad content.
  if (blob.size !== storedSize || blob.size > MAX_PHOTO_BYTES) {
    return NextResponse.json({ ok: false, error: RETRY_ERROR }, { status: 503 });
  }

  const buffer = Buffer.from(await blob.arrayBuffer());
  if (buffer.byteLength !== storedSize) {
    return NextResponse.json({ ok: false, error: RETRY_ERROR }, { status: 503 });
  }

  // The real bytes are in hand now. An empty file is positively invalid.
  if (storedSize <= 0 || buffer.byteLength === 0) {
    await discardUnconfirmed(admin, path);
    return NextResponse.json(
      { ok: false, error: PHOTO_EMPTY_ERROR },
      { status: 400 },
    );
  }

  const head = new Uint8Array(buffer.subarray(0, PHOTO_SIGNATURE_BYTES));
  const detected = detectPhotoMimeType(head);

  if (!detected) {
    await discardUnconfirmed(admin, path);
    return NextResponse.json(
      { ok: false, error: PHOTO_SIGNATURE_ERROR },
      { status: 400 },
    );
  }

  // The stored extension must match the bytes.
  const extension = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
  if (photoExtensionFor(detected) !== extension) {
    await discardUnconfirmed(admin, path);
    return NextResponse.json(
      { ok: false, error: PATH_MISMATCH_ERROR },
      { status: 400 },
    );
  }

  // If storage recorded a content type, it must match the bytes too.
  if (
    typeof storedContentType === "string" &&
    storedContentType &&
    storedContentType.toLowerCase() !== detected
  ) {
    await discardUnconfirmed(admin, path);
    return NextResponse.json(
      { ok: false, error: PATH_MISMATCH_ERROR },
      { status: 400 },
    );
  }

  const { data: signed } = await admin.storage
    .from(STORY_MEDIA_BUCKET)
    .createSignedUrl(path, 3600);

  await recordOwnerActivity(admin, {
    ownerId: owner.id,
    ownerEmail: owner.email,
    action: "create",
    area: "media",
    entityType: "storage_object",
    entityId: path,
    summary: `Confirmed uploaded photo "${path}".`,
  });

  return NextResponse.json({
    ok: true,
    path,
    signedUrl: signed?.signedUrl ?? null,
  });
}
