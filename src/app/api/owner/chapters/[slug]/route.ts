import { NextResponse } from "next/server";
import { requireOwnerApiUser } from "@/lib/auth/guards";
import { requireOwnerMutationGuard } from "@/lib/owner/api-guard";
import { recordOwnerActivity } from "@/lib/owner/activity-log";
import type { BirthdayCakeContent } from "@/lib/adventures/birthday-cake-data";
import {
  getDefaultChapterContent,
  isCmsManagedChapterSlug,
  validateChapterPayload,
} from "@/lib/owner/chapter-schemas";
import { resolveBirthdayCakeSignedPhotos } from "@/lib/story/chapter-content";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

function isMissingChapterTableError(
  error: { code?: string; message?: string } | null,
): boolean {
  if (!error) return false;
  if (error.code === "42P01" || error.code === "PGRST205" || error.code === "PGRST202") {
    return true;
  }
  const msg = (error.message ?? "").toLowerCase();
  return (
    (msg.includes("chapter_content") || msg.includes("save_chapter_draft")) &&
    (msg.includes("does not exist") || msg.includes("schema cache"))
  );
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const owner = await requireOwnerApiUser();
  if (!owner) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const { slug } = await context.params;
  if (!isCmsManagedChapterSlug(slug)) {
    return NextResponse.json(
      { ok: false, error: "This chapter does not have a CMS content schema yet." },
      { status: 404 },
    );
  }

  const defaults = getDefaultChapterContent(slug);
  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({
      ok: true,
      migrationPending: true,
      slug,
      draft: defaults,
      published: null,
      draftVersion: 0,
      isSampleContent: true,
      hasPublishedVersion: false,
      publishedVersion: null,
      versions: [],
    });
  }

  const { data: rows, error } = await admin
    .from("chapter_content")
    .select("id, status, version, payload, is_sample_content, published_at, updated_at")
    .eq("chapter_slug", slug)
    .order("version", { ascending: false });

  if (error) {
    if (isMissingChapterTableError(error)) {
      return NextResponse.json({
        ok: true,
        migrationPending: true,
        slug,
        draft: defaults,
        published: null,
        draftVersion: 0,
        isSampleContent: true,
        hasPublishedVersion: false,
        publishedVersion: null,
        versions: [],
      });
    }
    return NextResponse.json(
      { ok: false, error: "Could not load chapter content." },
      { status: 500 },
    );
  }

  const draftRow = (rows ?? []).find((r) => r.status === "draft") ?? null;
  const publishedRow = (rows ?? []).find((r) => r.status === "published") ?? null;
  const versions = (rows ?? [])
    .filter((r) => r.status === "published" || r.status === "archived")
    .map((r) => ({
      id: String(r.id),
      version: Number(r.version),
      status: String(r.status),
      payload: r.payload ?? null,
      isSampleContent: Boolean(r.is_sample_content),
      publishedAt: r.published_at ? String(r.published_at) : null,
      updatedAt: r.updated_at ? String(r.updated_at) : null,
    }));

  let draftPayload = draftRow?.payload ?? defaults;
  let publishedPayload = publishedRow?.payload ?? null;
  if (slug === "birthday-cake") {
    draftPayload =
      (await resolveBirthdayCakeSignedPhotos(draftPayload as BirthdayCakeContent))
        .content ?? draftPayload;
    if (publishedPayload) {
      publishedPayload =
        (
          await resolveBirthdayCakeSignedPhotos(
            publishedPayload as BirthdayCakeContent,
          )
        ).content ?? publishedPayload;
    }
  }

  return NextResponse.json({
    ok: true,
    migrationPending: false,
    slug,
    draft: draftPayload,
    published: publishedPayload,
    draftVersion: draftRow ? Number(draftRow.version) : 0,
    isSampleContent: draftRow ? Boolean(draftRow.is_sample_content) : true,
    hasPublishedVersion: Boolean(publishedRow),
    publishedVersion: publishedRow ? Number(publishedRow.version) : null,
    versions,
  });
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const guard = await requireOwnerMutationGuard(request, { scope: "chapter-draft" });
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
    payload?: unknown;
    expectedVersion?: unknown;
    isSampleContent?: unknown;
  } | null;

  // Mandatory optimistic concurrency version check.
  if (
    typeof body?.expectedVersion !== "number" ||
    !Number.isInteger(body.expectedVersion) ||
    body.expectedVersion < 0
  ) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "expectedVersion is required and must be a non-negative integer (use 0 for the first draft).",
      },
      { status: 400 },
    );
  }

  const validation = validateChapterPayload(slug, body?.payload);
  if (!validation.ok || !validation.data) {
    return NextResponse.json(
      {
        ok: false,
        error: validation.errors[0] ?? "Chapter content failed validation.",
        errors: validation.errors,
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

  const expectedVersion = body.expectedVersion;
  const isSampleContent =
    typeof body?.isSampleContent === "boolean"
      ? body.isSampleContent
      : Boolean(validation.data.isSampleContent);

  const { data, error } = await admin.rpc("save_chapter_draft", {
    p_chapter_slug: slug,
    p_expected_version: expectedVersion,
    p_payload: { ...validation.data, isSampleContent },
    p_is_sample_content: isSampleContent,
  });

  if (error) {
    if (isMissingChapterTableError(error)) {
      return NextResponse.json(
        {
          ok: false,
          migrationPending: true,
          error:
            "The chapter_content migration has not been applied to this database yet. Apply migration 20261222100000_chapter_content_versions.sql after approval to save drafts.",
        },
        { status: 503 },
      );
    }

    const msg = error.message || "Could not save chapter draft.";
    const status = msg.includes("changed since it was loaded")
      ? 409
      : error.code === "23514"
        ? 400
        : 500;
    return NextResponse.json({ ok: false, error: msg }, { status });
  }

  const row = Array.isArray(data) ? data[0] : data;
  const version = Number(row?.version ?? 1);

  await recordOwnerActivity(admin, {
    ownerId: owner.id,
    ownerEmail: owner.email,
    action: "save_draft",
    area: "chapter",
    entityType: "chapter_content",
    entityId: slug,
    summary: `Saved draft v${version} for chapter "${slug}".`,
  });

  return NextResponse.json({
    ok: true,
    slug,
    chapterContentId: row?.chapter_content_id ? String(row.chapter_content_id) : null,
    version,
    isSampleContent,
  });
}
