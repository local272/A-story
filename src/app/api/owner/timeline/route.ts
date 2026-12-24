import { NextResponse } from "next/server";
import { requireOwnerMutationGuard } from "@/lib/owner/api-guard";
import {
  isMediaPathInUse,
  isMediaReservedForDeletion,
} from "@/lib/media/path-usage";
import {
  STORY_MEDIA_PATH_ERROR,
  isValidStoryMediaPath,
} from "@/lib/media/storage-path";
import { recordOwnerActivity } from "@/lib/owner/activity-log";
import { STORY_MEDIA_BUCKET } from "@/lib/story/data";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const MAX_TITLE_LENGTH = 200;
const MAX_DATE_LENGTH = 100;
const MAX_DESCRIPTION_LENGTH = 4000;

export async function POST(request: Request) {
  const guard = await requireOwnerMutationGuard(request, { scope: "timeline-create" });
  if (!guard.ok) return guard.response;
  const { owner } = guard;

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Database is not configured." },
      { status: 503 },
    );
  }

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;

  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const eventDate =
    typeof body?.eventDate === "string" ? body.eventDate.trim() : "";
  const description =
    typeof body?.description === "string" ? body.description.trim() : "";
  const rawImagePath =
    typeof body?.imagePath === "string" && body.imagePath.trim()
      ? body.imagePath.trim()
      : null;
  const sortOrder =
    typeof body?.sortOrder === "number" && Number.isFinite(body.sortOrder)
      ? Math.floor(body.sortOrder)
      : 0;
  const isPublished = Boolean(body?.isPublished);

  if (!title || !eventDate) {
    return NextResponse.json(
      { ok: false, error: "Title and date are required." },
      { status: 400 },
    );
  }

  if (
    title.length > MAX_TITLE_LENGTH ||
    eventDate.length > MAX_DATE_LENGTH ||
    description.length > MAX_DESCRIPTION_LENGTH
  ) {
    return NextResponse.json(
      { ok: false, error: "One or more timeline fields exceed the allowed length." },
      { status: 400 },
    );
  }

  if (rawImagePath && !isValidStoryMediaPath(rawImagePath)) {
    return NextResponse.json(
      { ok: false, error: STORY_MEDIA_PATH_ERROR },
      { status: 400 },
    );
  }

  if (rawImagePath) {
    const reservation = await isMediaReservedForDeletion(admin, rawImagePath);
    if (reservation.reserved) {
      return NextResponse.json(
        {
          ok: false,
          error: reservation.checkFailed
            ? "Could not verify media deletion reservation state."
            : "This image is currently reserved for deletion and cannot be attached.",
        },
        { status: reservation.checkFailed ? 503 : 409 },
      );
    }
  }

  const { data, error } = await admin
    .from("timeline_events")
    .insert({
      title,
      event_date: eventDate,
      description,
      image_path: rawImagePath,
      sort_order: sortOrder,
      is_published: isPublished,
    })
    .select()
    .single();

  if (error || !data) {
    return NextResponse.json(
      { ok: false, error: "Could not save timeline event." },
      { status: 500 },
    );
  }

  let imageUrl: string | null = null;
  if (data.image_path) {
    const { data: signed } = await admin.storage
      .from(STORY_MEDIA_BUCKET)
      .createSignedUrl(String(data.image_path), 3600);
    imageUrl = signed?.signedUrl ?? null;
  }

  await recordOwnerActivity(admin, {
    ownerId: owner.id,
    ownerEmail: owner.email,
    action: "create",
    area: "timeline",
    entityType: "timeline_event",
    entityId: String(data.id),
    summary: `Created timeline milestone "${String(data.title)}"${isPublished ? " (published)" : " (draft)"}.`,
  });

  return NextResponse.json({
    ok: true,
    item: {
      id: String(data.id),
      title: String(data.title),
      eventDate: String(data.event_date),
      description: String(data.description ?? ""),
      imagePath: data.image_path ? String(data.image_path) : null,
      imageUrl,
      sortOrder: Number(data.sort_order ?? 0),
      isPublished: Boolean(data.is_published),
      updatedAt: data.updated_at ? String(data.updated_at) : null,
    },
  });
}

export async function PATCH(request: Request) {
  const guard = await requireOwnerMutationGuard(request, { scope: "timeline-update" });
  if (!guard.ok) return guard.response;
  const { owner } = guard;

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Database is not configured." },
      { status: 503 },
    );
  }

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;

  const id = typeof body?.id === "string" ? body.id.trim() : "";
  if (!id) {
    return NextResponse.json({ ok: false, error: "Missing event id." }, { status: 400 });
  }

  const expectedUpdatedAt =
    typeof body?.expectedUpdatedAt === "string" && body.expectedUpdatedAt.trim()
      ? body.expectedUpdatedAt.trim()
      : null;

  if (!expectedUpdatedAt) {
    return NextResponse.json(
      {
        ok: false,
        error: "expectedUpdatedAt is required to update a timeline milestone.",
      },
      { status: 400 },
    );
  }

  if (
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(expectedUpdatedAt) ||
    !Number.isFinite(Date.parse(expectedUpdatedAt))
  ) {
    return NextResponse.json(
      { ok: false, error: "Malformed expectedUpdatedAt timestamp." },
      { status: 400 },
    );
  }

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (typeof body?.title === "string") {
    const trimmed = body.title.trim();
    if (!trimmed || trimmed.length > MAX_TITLE_LENGTH) {
      return NextResponse.json(
        { ok: false, error: "Timeline title must be 1–200 characters." },
        { status: 400 },
      );
    }
    updates.title = trimmed;
  }
  if (typeof body?.eventDate === "string") {
    const trimmed = body.eventDate.trim();
    if (!trimmed || trimmed.length > MAX_DATE_LENGTH) {
      return NextResponse.json(
        { ok: false, error: "Timeline date must be 1–100 characters." },
        { status: 400 },
      );
    }
    updates.event_date = trimmed;
  }
  if (typeof body?.description === "string") {
    const trimmed = body.description.trim();
    if (trimmed.length > MAX_DESCRIPTION_LENGTH) {
      return NextResponse.json(
        { ok: false, error: "Timeline description must be 4,000 characters or fewer." },
        { status: 400 },
      );
    }
    updates.description = trimmed;
  }
  if (body && "imagePath" in body) {
    const nextPath =
      typeof body.imagePath === "string" && body.imagePath.trim()
        ? body.imagePath.trim()
        : null;
    if (nextPath && !isValidStoryMediaPath(nextPath)) {
      return NextResponse.json(
        { ok: false, error: STORY_MEDIA_PATH_ERROR },
        { status: 400 },
      );
    }
    updates.image_path = nextPath;
  }
  if (typeof body?.sortOrder === "number" && Number.isFinite(body.sortOrder)) {
    updates.sort_order = Math.floor(body.sortOrder);
  }
  if (typeof body?.isPublished === "boolean") {
    updates.is_published = body.isPublished;
  }

  let query = admin.from("timeline_events").update(updates).eq("id", id);
  if (expectedUpdatedAt) {
    query = query.eq("updated_at", expectedUpdatedAt);
  }

  const { data, error } = await query.select().maybeSingle();

  if (error) {
    return NextResponse.json(
      { ok: false, error: "Could not update timeline event." },
      { status: 500 },
    );
  }

  if (!data) {
    if (expectedUpdatedAt) {
      const { data: exists } = await admin
        .from("timeline_events")
        .select("id")
        .eq("id", id)
        .maybeSingle();
      if (exists) {
        return NextResponse.json(
          {
            ok: false,
            code: "VERSION_CONFLICT",
            error:
              "This timeline milestone was updated in another tab. Reload to get the latest version.",
          },
          { status: 409 },
        );
      }
    }
    return NextResponse.json(
      { ok: false, error: "Timeline event not found." },
      { status: 404 },
    );
  }

  let imageUrl: string | null = null;
  if (data.image_path) {
    const { data: signed } = await admin.storage
      .from(STORY_MEDIA_BUCKET)
      .createSignedUrl(String(data.image_path), 3600);
    imageUrl = signed?.signedUrl ?? null;
  }

  await recordOwnerActivity(admin, {
    ownerId: owner.id,
    ownerEmail: owner.email,
    action: "update",
    area: "timeline",
    entityType: "timeline_event",
    entityId: String(data.id),
    summary: `Updated timeline milestone "${String(data.title)}".`,
  });

  return NextResponse.json({
    ok: true,
    item: {
      id: String(data.id),
      title: String(data.title),
      eventDate: String(data.event_date),
      description: String(data.description ?? ""),
      imagePath: data.image_path ? String(data.image_path) : null,
      imageUrl,
      sortOrder: Number(data.sort_order ?? 0),
      isPublished: Boolean(data.is_published),
      updatedAt: data.updated_at ? String(data.updated_at) : null,
    },
  });
}

export async function DELETE(request: Request) {
  const guard = await requireOwnerMutationGuard(request, { scope: "timeline-delete" });
  if (!guard.ok) return guard.response;
  const { owner } = guard;

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Database is not configured." },
      { status: 503 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    id?: unknown;
  } | null;
  const id = typeof body?.id === "string" ? body.id.trim() : "";

  if (!id) {
    return NextResponse.json({ ok: false, error: "Missing event id." }, { status: 400 });
  }

  const { data: existing, error: lookupError } = await admin
    .from("timeline_events")
    .select("title, image_path")
    .eq("id", id)
    .maybeSingle();

  if (lookupError) {
    return NextResponse.json(
      { ok: false, error: "Could not verify timeline event before deletion." },
      { status: 500 },
    );
  }

  if (!existing) {
    return NextResponse.json(
      { ok: false, error: "Timeline event not found." },
      { status: 404 },
    );
  }

  const { error } = await admin.from("timeline_events").delete().eq("id", id);
  if (error) {
    return NextResponse.json(
      { ok: false, error: "Could not delete timeline event." },
      { status: 500 },
    );
  }

  let imagePreserved = false;
  let imageRemoved = false;

  if (existing.image_path) {
    const imagePath = String(existing.image_path);
    const inUse = await isMediaPathInUse(admin, imagePath);
    if (inUse) {
      imagePreserved = true;
    } else if (isValidStoryMediaPath(imagePath)) {
      const { error: removeError } = await admin.storage
        .from(STORY_MEDIA_BUCKET)
        .remove([imagePath]);
      if (removeError) {
        await recordOwnerActivity(admin, {
          ownerId: owner.id,
          ownerEmail: owner.email,
          action: "delete",
          area: "timeline",
          entityType: "timeline_event",
          entityId: id,
          summary: `Deleted timeline milestone "${String(existing.title ?? id)}" (storage cleanup failed).`,
        });
        return NextResponse.json(
          {
            ok: false,
            deleted: true,
            imagePreserved: false,
            imageRemoved: false,
            error:
              "Timeline event was removed, but its unused image could not be deleted from storage.",
          },
          { status: 500 },
        );
      }
      imageRemoved = true;
    } else {
      imagePreserved = true;
    }
  }

  await recordOwnerActivity(admin, {
    ownerId: owner.id,
    ownerEmail: owner.email,
    action: "delete",
    area: "timeline",
    entityType: "timeline_event",
    entityId: id,
    summary: `Deleted timeline milestone "${String(existing.title ?? id)}"${imagePreserved ? " (shared image preserved)" : ""}.`,
  });

  return NextResponse.json({
    ok: true,
    deleted: true,
    imagePreserved,
    imageRemoved,
  });
}
