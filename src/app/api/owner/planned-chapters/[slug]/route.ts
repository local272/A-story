import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { requireOwnerApiUser } from "@/lib/auth/guards";
import { recordOwnerActivity, recordOwnerFailure } from "@/lib/owner/activity-log";
import { requireOwnerMutationGuard } from "@/lib/owner/api-guard";
import {
  checkPlannedChapterPublishReadiness,
  isPlannedEditableSlug,
  validatePlannedChapterPayload,
} from "@/lib/owner/planned-chapter-schemas";
import {
  getPlannedChapterState,
  savePlannedChapterState,
} from "@/lib/owner/planned-chapters-store";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const owner = await requireOwnerApiUser();
  if (!owner) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized." },
      { status: 401 },
    );
  }

  const { slug } = await context.params;
  if (!isPlannedEditableSlug(slug)) {
    return NextResponse.json(
      { ok: false, error: "Unsupported chapter slug." },
      { status: 404 },
    );
  }

  const { state, migrationPending } = await getPlannedChapterState(slug);
  return NextResponse.json({
    ok: true,
    migrationPending,
    slug,
    draft: state.draft,
    published: state.published,
    draftVersion: state.draftVersion,
    publishedVersion: state.publishedVersion,
    hasPublishedVersion: Boolean(state.published),
    isSampleContent: state.draft.isSampleContent,
    updatedAt: state.updatedAt,
  });
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const guard = await requireOwnerMutationGuard(request, {
    scope: "planned-chapter-draft",
  });
  if (!guard.ok) return guard.response;
  const { owner } = guard;

  const { slug } = await context.params;
  if (!isPlannedEditableSlug(slug)) {
    return NextResponse.json(
      { ok: false, error: "Unsupported chapter slug." },
      { status: 404 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    payload?: unknown;
    expectedVersion?: unknown;
  } | null;

  const validated = validatePlannedChapterPayload(slug, body?.payload);
  if (!validated.ok) {
    return NextResponse.json(
      { ok: false, error: validated.error },
      { status: 400 },
    );
  }

  const { state, migrationPending } = await getPlannedChapterState(slug);
  if (migrationPending) {
    return NextResponse.json(
      {
        ok: false,
        migrationPending: true,
        error:
          "Site settings table (20261224100000_site_design_settings.sql) is not applied yet.",
      },
      { status: 503 },
    );
  }

  if (
    typeof body?.expectedVersion === "number" &&
    body.expectedVersion !== state.draftVersion
  ) {
    return NextResponse.json(
      {
        ok: false,
        code: "VERSION_CONFLICT",
        error:
          "The chapter draft changed since it was loaded. Reload and try again.",
      },
      { status: 409 },
    );
  }

  const nextVersion = state.draftVersion + 1;
  const saveRes = await savePlannedChapterState(slug, owner.id, {
    ...state,
    draft: validated.data,
    draftVersion: nextVersion,
    updatedAt: new Date().toISOString(),
  });

  const admin = createSupabaseAdminClient();
  if (!saveRes.ok) {
    if (admin) {
      await recordOwnerFailure(admin, {
        ownerId: owner.id,
        ownerEmail: owner.email,
        action: "save_draft",
        area: "chapter",
        entityType: "planned_chapter",
        entityId: slug,
        reason: saveRes.error,
      });
    }
    return NextResponse.json(
      {
        ok: false,
        migrationPending: saveRes.migrationPending,
        error: saveRes.error,
      },
      { status: saveRes.migrationPending ? 503 : 500 },
    );
  }

  if (admin) {
    await recordOwnerActivity(admin, {
      ownerId: owner.id,
      ownerEmail: owner.email,
      action: "save_draft",
      area: "chapter",
      entityType: "planned_chapter",
      entityId: slug,
      summary: `Saved draft v${nextVersion} for chapter "${slug}".`,
    });
  }

  return NextResponse.json({
    ok: true,
    slug,
    version: nextVersion,
    draft: validated.data,
    isSampleContent: validated.data.isSampleContent,
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const guard = await requireOwnerMutationGuard(request, {
    scope: "planned-chapter-publish",
  });
  if (!guard.ok) return guard.response;
  const { owner } = guard;

  const { slug } = await context.params;
  if (!isPlannedEditableSlug(slug)) {
    return NextResponse.json(
      { ok: false, error: "Unsupported chapter slug." },
      { status: 404 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    expectedVersion?: unknown;
  } | null;

  const { state, migrationPending } = await getPlannedChapterState(slug);
  if (migrationPending) {
    return NextResponse.json(
      {
        ok: false,
        migrationPending: true,
        error:
          "Site settings table (20261224100000_site_design_settings.sql) is not applied yet.",
      },
      { status: 503 },
    );
  }

  if (state.draftVersion < 1) {
    return NextResponse.json(
      { ok: false, error: "Save your draft changes before publishing." },
      { status: 400 },
    );
  }

  if (
    typeof body?.expectedVersion === "number" &&
    body.expectedVersion !== state.draftVersion
  ) {
    return NextResponse.json(
      {
        ok: false,
        code: "VERSION_CONFLICT",
        error:
          "The chapter draft changed since it was loaded. Reload and try again.",
      },
      { status: 409 },
    );
  }

  const readyCheck = checkPlannedChapterPublishReadiness(slug, state.draft);
  if (!readyCheck.ok) {
    return NextResponse.json(
      { ok: false, error: readyCheck.error },
      { status: 400 },
    );
  }

  const publishedVersion = state.draftVersion;
  const nextDraftVersion = publishedVersion + 1;

  const saveRes = await savePlannedChapterState(slug, owner.id, {
    draft: state.draft,
    published: state.draft,
    draftVersion: nextDraftVersion,
    publishedVersion,
    updatedAt: new Date().toISOString(),
  });

  const admin = createSupabaseAdminClient();
  if (!saveRes.ok) {
    if (admin) {
      await recordOwnerFailure(admin, {
        ownerId: owner.id,
        ownerEmail: owner.email,
        action: "publish",
        area: "chapter",
        entityType: "planned_chapter",
        entityId: slug,
        reason: saveRes.error,
      });
    }
    return NextResponse.json(
      { ok: false, error: saveRes.error },
      { status: 500 },
    );
  }

  if (admin) {
    await recordOwnerActivity(admin, {
      ownerId: owner.id,
      ownerEmail: owner.email,
      action: "publish",
      area: "chapter",
      entityType: "planned_chapter",
      entityId: slug,
      summary: `Published v${publishedVersion} for chapter "${slug}".`,
    });
  }

  try {
    revalidatePath("/garden");
    revalidatePath("/owner");
  } catch {
    // Non-fatal outside request context
  }

  return NextResponse.json({
    ok: true,
    slug,
    publishedVersion,
    newDraftVersion: nextDraftVersion,
    published: state.draft,
  });
}
