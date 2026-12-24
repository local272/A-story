import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { requireOwnerMutationGuard } from "@/lib/owner/api-guard";
import { recordOwnerActivity } from "@/lib/owner/activity-log";
import { isCmsManagedChapterSlug } from "@/lib/owner/chapter-schemas";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const guard = await requireOwnerMutationGuard(request, { scope: "chapter-restore" });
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
    sourceId?: unknown;
    expectedVersion?: unknown;
  } | null;

  const sourceId = typeof body?.sourceId === "string" ? body.sourceId.trim() : "";
  if (!sourceId) {
    return NextResponse.json(
      { ok: false, error: "Missing source version id." },
      { status: 400 },
    );
  }

  if (
    typeof body?.expectedVersion !== "number" ||
    !Number.isInteger(body.expectedVersion) ||
    body.expectedVersion < 0
  ) {
    return NextResponse.json(
      {
        ok: false,
        error: "expectedVersion is required and must be a non-negative integer.",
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

  // Defense-in-depth: verify source version belongs to THIS chapter slug before calling RPC.
  const { data: sourceRow, error: sourceError } = await admin
    .from("chapter_content")
    .select("id, chapter_slug, status")
    .eq("id", sourceId)
    .eq("chapter_slug", slug)
    .maybeSingle();

  if (sourceError) {
    const missing =
      sourceError.code === "42P01" || sourceError.code === "PGRST205";
    return NextResponse.json(
      {
        ok: false,
        error: missing
          ? "The chapter_content migration has not been applied to this database yet."
          : "Could not verify source version.",
      },
      { status: missing ? 503 : 500 },
    );
  }

  if (!sourceRow) {
    return NextResponse.json(
      {
        ok: false,
        error: "Source version was not found for this chapter.",
      },
      { status: 404 },
    );
  }

  const { data, error } = await admin.rpc("restore_chapter_version", {
    p_chapter_slug: slug,
    p_source_id: sourceId,
    p_expected_version: body.expectedVersion,
  });

  if (error) {
    const msg = error.message || "Could not restore chapter version.";
    const status = msg.includes("changed since it was loaded")
      ? 409
      : msg.includes("not found")
        ? 404
        : error.code === "23514"
          ? 400
          : error.code === "PGRST202" || error.code === "42883"
            ? 503
            : 500;
    return NextResponse.json({ ok: false, error: msg }, { status });
  }

  const row = Array.isArray(data) ? data[0] : data;
  const newDraftVersion = Number(row?.new_draft_version ?? 0);

  await recordOwnerActivity(admin, {
    ownerId: owner.id,
    ownerEmail: owner.email,
    action: "restore",
    area: "chapter",
    entityType: "chapter_content",
    entityId: slug,
    summary: `Restored previous version into draft v${newDraftVersion} for chapter "${slug}".`,
  });

  try {
    revalidatePath("/garden");
  } catch {
    // Non-fatal outside Next.js request context
  }

  return NextResponse.json({
    ok: true,
    slug,
    newDraftId: row?.new_draft_id ? String(row.new_draft_id) : null,
    newDraftVersion,
  });
}
