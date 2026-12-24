import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { requireOwnerApiUser } from "@/lib/auth/guards";
import { requireOwnerMutationGuard } from "@/lib/owner/api-guard";
import { recordOwnerActivity, recordOwnerFailure } from "@/lib/owner/activity-log";
import { getChapterDefinition } from "@/lib/owner/chapter-registry";
import {
  DEFAULT_CHAPTER_DESIGN_METADATA,
  getChapterSettingsMap,
  isMissingSettingsRelationError,
  validateChapterDesignMetadata,
} from "@/lib/owner/design-settings";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const CHAPTER_SETTINGS_SUPPORTED_SLUGS = new Set([
  "relationship-timeline",
  "memories-gallery",
  "ten-reasons",
  "story-quiz",
  "treasure-hunt",
  "photo-puzzle",
  "scratch-cards",
  "wheel-of-wishes",
  "our-constellation",
  "personal-letter",
  "open-when-letters",
  "virtual-gifts",
  "birthday-cake",
  "confetti-fireworks",
  "final-birthday-message",
]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const owner = await requireOwnerApiUser();
  if (!owner) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const { slug } = await context.params;
  if (!CHAPTER_SETTINGS_SUPPORTED_SLUGS.has(slug)) {
    return NextResponse.json(
      { ok: false, error: "Chapter settings are not editable for this protected chapter." },
      { status: 404 },
    );
  }

  const { map, migrationPending } = await getChapterSettingsMap();
  const existing = map.get(slug);

  return NextResponse.json({
    ok: true,
    migrationPending,
    settings: existing ?? {
      chapterSlug: slug,
      displayTitle: null,
      displaySubtitle: null,
      isVisible: true,
      design: { ...DEFAULT_CHAPTER_DESIGN_METADATA },
      updatedAt: null,
    },
  });
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const guard = await requireOwnerMutationGuard(request, { scope: "chapter-settings" });
  if (!guard.ok) return guard.response;
  const { owner } = guard;

  const { slug } = await context.params;
  if (!CHAPTER_SETTINGS_SUPPORTED_SLUGS.has(slug)) {
    return NextResponse.json(
      { ok: false, error: "Chapter settings are not editable for this protected chapter." },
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

  const body = (await request.json().catch(() => null)) as {
    displayTitle?: unknown;
    displaySubtitle?: unknown;
    isVisible?: unknown;
    design?: unknown;
    confirmHideSequential?: unknown;
  } | null;

  const displayTitle =
    body?.displayTitle === null || body?.displayTitle === undefined
      ? null
      : typeof body.displayTitle === "string"
        ? body.displayTitle.trim() || null
        : undefined;

  const displaySubtitle =
    body?.displaySubtitle === null || body?.displaySubtitle === undefined
      ? null
      : typeof body.displaySubtitle === "string"
        ? body.displaySubtitle.trim() || null
        : undefined;

  if (displayTitle === undefined || (displayTitle && displayTitle.length > 120)) {
    return NextResponse.json(
      { ok: false, error: "Display title must be 120 characters or fewer." },
      { status: 400 },
    );
  }
  if (
    displaySubtitle === undefined ||
    (displaySubtitle && displaySubtitle.length > 200)
  ) {
    return NextResponse.json(
      { ok: false, error: "Display subtitle must be 200 characters or fewer." },
      { status: 400 },
    );
  }

  const isVisible = body?.isVisible === undefined ? true : Boolean(body.isVisible);
  const def = getChapterDefinition(slug as Parameters<typeof getChapterDefinition>[0]);
  if (
    !isVisible &&
    def?.contentStatus === "ready" &&
    slug !== "birthday-cake" &&
    body?.confirmHideSequential !== true
  ) {
    return NextResponse.json(
      {
        ok: false,
        requiresConfirmation: true,
        error:
          "Hiding a live sequential chapter can affect guest progression. Confirm before hiding.",
      },
      { status: 409 },
    );
  }

  const designCheck = validateChapterDesignMetadata(body?.design);
  if (!designCheck.ok) {
    return NextResponse.json(
      { ok: false, error: designCheck.error },
      { status: 400 },
    );
  }

  const { data, error } = await admin
    .from("chapter_settings")
    .upsert(
      {
        chapter_slug: slug,
        display_title: displayTitle,
        display_subtitle: displaySubtitle,
        is_visible: isVisible,
        metadata: designCheck.data,
        updated_by: owner.id,
      },
      { onConflict: "chapter_slug" },
    )
    .select("chapter_slug, display_title, display_subtitle, is_visible, metadata, updated_at")
    .single();

  if (error) {
    if (isMissingSettingsRelationError(error, "chapter_settings")) {
      return NextResponse.json(
        {
          ok: false,
          migrationPending: true,
          error:
            "Chapter settings migration (20261222100100_chapter_settings.sql) is not applied yet.",
        },
        { status: 503 },
      );
    }
    await recordOwnerFailure(admin, {
      ownerId: owner.id,
      ownerEmail: owner.email,
      action: "settings_update",
      area: "settings",
      entityType: "chapter_settings",
      entityId: slug,
      reason: `Could not save settings for "${slug}".`,
    });
    return NextResponse.json(
      { ok: false, error: "Could not save chapter settings." },
      { status: 500 },
    );
  }

  await recordOwnerActivity(admin, {
    ownerId: owner.id,
    ownerEmail: owner.email,
    action: "settings_update",
    area: "settings",
    entityType: "chapter_settings",
    entityId: slug,
    summary: `Updated chapter settings for "${slug}".`,
  });

  revalidatePath("/garden");
  revalidatePath("/owner");

  return NextResponse.json({
    ok: true,
    settings: {
      chapterSlug: String(data.chapter_slug),
      displayTitle: data.display_title ? String(data.display_title) : null,
      displaySubtitle: data.display_subtitle ? String(data.display_subtitle) : null,
      isVisible: data.is_visible !== false,
      design: designCheck.data,
      updatedAt: data.updated_at ? String(data.updated_at) : null,
    },
  });
}
