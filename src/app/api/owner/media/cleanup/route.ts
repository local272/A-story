import { NextResponse } from "next/server";
import { requireOwnerMutationGuard } from "@/lib/owner/api-guard";
import { isMediaPathInUse } from "@/lib/media/path-usage";
import { verifyUploadToken } from "@/lib/media/upload-token";
import { recordOwnerActivity } from "@/lib/owner/activity-log";
import { STORY_MEDIA_BUCKET } from "@/lib/story/data";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * Cancel one upload that was never confirmed.
 *
 * The path comes from the owner's signed token. A file that a saved row still
 * uses is never removed. Repeating this call is safe.
 */
export async function POST(request: Request) {
  const guard = await requireOwnerMutationGuard(request, { scope: "media-cleanup" });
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
    return NextResponse.json(
      { ok: false, error: "Upload authorization is invalid or expired." },
      { status: 400 },
    );
  }

  const { path } = verified.claims;

  if (await isMediaPathInUse(admin, path)) {
    return NextResponse.json(
      { ok: false, error: "This photo is already saved and cannot be removed." },
      { status: 409 },
    );
  }

  const { error } = await admin.storage
    .from(STORY_MEDIA_BUCKET)
    .remove([path]);

  if (error) {
    return NextResponse.json(
      { ok: false, error: "Could not remove the unused upload." },
      { status: 500 },
    );
  }

  await recordOwnerActivity(admin, {
    ownerId: owner.id,
    ownerEmail: owner.email,
    action: "media_delete",
    area: "media",
    entityType: "storage_object",
    entityId: path,
    summary: `Cleaned up unconfirmed upload "${path}".`,
  });

  return NextResponse.json({ ok: true });
}
