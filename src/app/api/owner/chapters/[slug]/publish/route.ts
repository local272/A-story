import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { requireOwnerMutationGuard } from "@/lib/owner/api-guard";
import { isValidStoryMediaPath } from "@/lib/media/storage-path";
import { recordOwnerActivity } from "@/lib/owner/activity-log";
import {
  isCmsManagedChapterSlug,
  validateChapterForPublish,
} from "@/lib/owner/chapter-schemas";
import type { BirthdayCakeContent } from "@/lib/adventures/birthday-cake-data";
import type { PhotoPuzzleContent } from "@/lib/adventures/types";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const STORY_MEDIA_BUCKET = "story-media";

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const guard = await requireOwnerMutationGuard(request, { scope: "chapter-publish" });
  if (!guard.ok) return guard.response;
  const { owner } = guard;

  const { slug } = await context.params;
  if (!isCmsManagedChapterSlug(slug)) {
    return NextResponse.json(
      { ok: false, error: "This chapter does not have a CMS content schema yet." },
      { status: 404 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    expectedVersion?: unknown;
  } | null;

  if (
    typeof body?.expectedVersion !== "number" ||
    !Number.isInteger(body.expectedVersion) ||
    body.expectedVersion < 1
  ) {
    return NextResponse.json(
      {
        ok: false,
        error: "expectedVersion is required and must be a positive integer.",
      },
      { status: 400 },
    );
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Database is not configured." },
      { status: 503 },
    );
  }

  // Server-side publish gate: inspect the saved draft BEFORE publishing.
  const { data: draftRow, error: draftError } = await admin
    .from("chapter_content")
    .select("id, version, payload, is_sample_content")
    .eq("chapter_slug", slug)
    .eq("status", "draft")
    .maybeSingle();

  if (draftError) {
    const missing =
      draftError.code === "42P01" || draftError.code === "PGRST205";
    return NextResponse.json(
      {
        ok: false,
        error: missing
          ? "The chapter_content migration has not been applied to this database yet."
          : "Could not load draft for publish validation.",
      },
      { status: missing ? 503 : 500 },
    );
  }

  if (!draftRow) {
    return NextResponse.json(
      { ok: false, error: "No draft exists for this chapter." },
      { status: 404 },
    );
  }

  if (Number(draftRow.version) !== body.expectedVersion) {
    return NextResponse.json(
      {
        ok: false,
        code: "VERSION_CONFLICT",
        error: "The chapter draft changed since it was loaded. Reload and try again.",
      },
      { status: 409 },
    );
  }

  const publishCheck = validateChapterForPublish(
    slug,
    draftRow.payload,
    Boolean(draftRow.is_sample_content),
  );
  if (!publishCheck.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: publishCheck.errors[0] ?? "Chapter draft cannot be published.",
        errors: publishCheck.errors,
      },
      { status: 400 },
    );
  }

  if (slug === "birthday-cake" && publishCheck.data) {
    const bc = publishCheck.data as BirthdayCakeContent;
    for (const slot of bc.journeyPhotos ?? []) {
      if (isValidStoryMediaPath(slot.imagePath)) {
        const { error: infoError } = await admin.storage
          .from(STORY_MEDIA_BUCKET)
          .info(slot.imagePath);
        if (infoError) {
          return NextResponse.json(
            {
              ok: false,
              error: `Memory #${slot.order} photo "${slot.imagePath}" was not found in private storage.`,
            },
            { status: 400 },
          );
        }
      }
    }
  }
  if (slug === "photo-puzzle" && publishCheck.data) {
    const pp = publishCheck.data as PhotoPuzzleContent;
    if (isValidStoryMediaPath(pp.photoSrc)) {
      const { error: infoError } = await admin.storage
        .from(STORY_MEDIA_BUCKET)
        .info(pp.photoSrc);
      if (infoError) {
        return NextResponse.json(
          {
            ok: false,
            error: `Referenced photo "${pp.photoSrc}" was not found in private storage.`,
          },
          { status: 400 },
        );
      }
    }
  }

  const { data, error } = await admin.rpc("publish_chapter_content", {
    p_chapter_slug: slug,
    p_expected_version: body.expectedVersion,
  });

  if (error) {
    const msg = error.message || "Could not publish chapter content.";
    const status = msg.includes("changed since it was loaded")
      ? 409
      : msg.includes("No draft exists")
        ? 404
        : msg.includes("Sample chapter content") || error.code === "23514"
          ? 400
          : error.code === "PGRST202" || error.code === "42883"
            ? 503
            : 500;
    return NextResponse.json({ ok: false, error: msg }, { status });
  }

  const row = Array.isArray(data) ? data[0] : data;
  const publishedVersion = Number(row?.published_version ?? 0);
  const newDraftVersion = Number(row?.new_draft_version ?? 0);

  await recordOwnerActivity(admin, {
    ownerId: owner.id,
    ownerEmail: owner.email,
    action: "publish",
    area: "chapter",
    entityType: "chapter_content",
    entityId: slug,
    summary: `Published v${publishedVersion} for chapter "${slug}".`,
  });

  try {
    revalidatePath("/garden");
  } catch {
    // Non-fatal outside Next.js request context
  }

  return NextResponse.json({
    ok: true,
    slug,
    publishedId: row?.published_id ? String(row.published_id) : null,
    publishedVersion,
    newDraftId: row?.new_draft_id ? String(row.new_draft_id) : null,
    newDraftVersion,
  });
}
