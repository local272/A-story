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
const MAX_CAPTION_LENGTH = 500;
const MAX_DESCRIPTION_LENGTH = 4000;
const MAX_DATE_LENGTH = 100;

export async function POST(request: Request) {
  const guard = await requireOwnerMutationGuard(request, { scope: "memories-create" });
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
  const caption = typeof body?.caption === "string" ? body.caption.trim() : "";
  const description =
    typeof body?.description === "string" ? body.description.trim() : "";
  const memoryDate =
    typeof body?.memoryDate === "string" ? body.memoryDate.trim() : "";
  const imagePath =
    typeof body?.imagePath === "string" ? body.imagePath.trim() : "";
  const sortOrder =
    typeof body?.sortOrder === "number" && Number.isFinite(body.sortOrder)
      ? Math.floor(body.sortOrder)
      : 0;
  const isPublished = Boolean(body?.isPublished);

  if (!imagePath) {
    return NextResponse.json(
      { ok: false, error: "A photograph is required." },
      { status: 400 },
    );
  }

  if (!isValidStoryMediaPath(imagePath)) {
    return NextResponse.json(
      { ok: false, error: STORY_MEDIA_PATH_ERROR },
      { status: 400 },
    );
  }

  {
    const reservation = await isMediaReservedForDeletion(admin, imagePath);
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

  if (
    title.length > MAX_TITLE_LENGTH ||
    caption.length > MAX_CAPTION_LENGTH ||
    description.length > MAX_DESCRIPTION_LENGTH ||
    memoryDate.length > MAX_DATE_LENGTH
  ) {
    return NextResponse.json(
      { ok: false, error: "One or more memory fields exceed the allowed length." },
      { status: 400 },
    );
  }

  const { data, error } = await admin
    .from("memories")
    .insert({
      title,
      caption,
      description,
      memory_date: memoryDate,
      image_path: imagePath,
      sort_order: sortOrder,
      is_published: isPublished,
    })
    .select()
    .single();

  if (error || !data) {
    return NextResponse.json(
      { ok: false, error: "Could not save memory." },
      { status: 500 },
    );
  }

  const { data: signed } = await admin.storage
    .from(STORY_MEDIA_BUCKET)
    .createSignedUrl(String(data.image_path), 3600);

  await recordOwnerActivity(admin, {
    ownerId: owner.id,
    ownerEmail: owner.email,
    action: "create",
    area: "memories",
    entityType: "memory",
    entityId: String(data.id),
    summary: `Added memory "${String(data.title || data.caption || "Untitled")}"${isPublished ? " (published)" : " (draft)"}.`,
  });

  return NextResponse.json({
    ok: true,
    item: {
      id: String(data.id),
      title: String(data.title ?? ""),
      caption: String(data.caption ?? ""),
      description: String(data.description ?? ""),
      memoryDate: String(data.memory_date ?? ""),
      imagePath: String(data.image_path),
      imageUrl: signed?.signedUrl ?? null,
      sortOrder: Number(data.sort_order ?? 0),
      isPublished: Boolean(data.is_published),
      updatedAt: data.updated_at ? String(data.updated_at) : null,
    },
  });
}

export async function PATCH(request: Request) {
  const guard = await requireOwnerMutationGuard(request, { scope: "memories-update" });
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
    return NextResponse.json({ ok: false, error: "Missing memory id." }, { status: 400 });
  }

  const expectedUpdatedAt =
    typeof body?.expectedUpdatedAt === "string" && body.expectedUpdatedAt.trim()
      ? body.expectedUpdatedAt.trim()
      : null;

  if (!expectedUpdatedAt) {
    return NextResponse.json(
      {
        ok: false,
        error: "expectedUpdatedAt is required to update a memory.",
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
    if (trimmed.length > MAX_TITLE_LENGTH) {
      return NextResponse.json(
        { ok: false, error: "Memory title must be 200 characters or fewer." },
        { status: 400 },
      );
    }
    updates.title = trimmed;
  }
  if (typeof body?.caption === "string") {
    const trimmed = body.caption.trim();
    if (trimmed.length > MAX_CAPTION_LENGTH) {
      return NextResponse.json(
        { ok: false, error: "Memory caption must be 500 characters or fewer." },
        { status: 400 },
      );
    }
    updates.caption = trimmed;
  }
  if (typeof body?.description === "string") {
    const trimmed = body.description.trim();
    if (trimmed.length > MAX_DESCRIPTION_LENGTH) {
      return NextResponse.json(
        { ok: false, error: "Memory description must be 4,000 characters or fewer." },
        { status: 400 },
      );
    }
    updates.description = trimmed;
  }
  if (typeof body?.memoryDate === "string") {
    const trimmed = body.memoryDate.trim();
    if (trimmed.length > MAX_DATE_LENGTH) {
      return NextResponse.json(
        { ok: false, error: "Memory date must be 100 characters or fewer." },
        { status: 400 },
      );
    }
    updates.memory_date = trimmed;
  }
  if (typeof body?.imagePath === "string" && body.imagePath.trim()) {
    const nextPath = body.imagePath.trim();
    if (!isValidStoryMediaPath(nextPath)) {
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

  let query = admin.from("memories").update(updates).eq("id", id);
  if (expectedUpdatedAt) {
    query = query.eq("updated_at", expectedUpdatedAt);
  }

  const { data, error } = await query.select().maybeSingle();

  if (error) {
    return NextResponse.json(
      { ok: false, error: "Could not update memory." },
      { status: 500 },
    );
  }

  if (!data) {
    if (expectedUpdatedAt) {
      const { data: exists } = await admin
        .from("memories")
        .select("id")
        .eq("id", id)
        .maybeSingle();
      if (exists) {
        return NextResponse.json(
          {
            ok: false,
            code: "VERSION_CONFLICT",
            error:
              "This memory was updated in another tab. Reload to get the latest version.",
          },
          { status: 409 },
        );
      }
    }
    return NextResponse.json(
      { ok: false, error: "Memory not found." },
      { status: 404 },
    );
  }

  const { data: signed } = await admin.storage
    .from(STORY_MEDIA_BUCKET)
    .createSignedUrl(String(data.image_path), 3600);

  await recordOwnerActivity(admin, {
    ownerId: owner.id,
    ownerEmail: owner.email,
    action: "update",
    area: "memories",
    entityType: "memory",
    entityId: String(data.id),
    summary: `Updated memory "${String(data.title || data.caption || "Untitled")}".`,
  });

  return NextResponse.json({
    ok: true,
    item: {
      id: String(data.id),
      title: String(data.title ?? ""),
      caption: String(data.caption ?? ""),
      description: String(data.description ?? ""),
      memoryDate: String(data.memory_date ?? ""),
      imagePath: String(data.image_path),
      imageUrl: signed?.signedUrl ?? null,
      sortOrder: Number(data.sort_order ?? 0),
      isPublished: Boolean(data.is_published),
      updatedAt: data.updated_at ? String(data.updated_at) : null,
    },
  });
}

export async function DELETE(request: Request) {
  const guard = await requireOwnerMutationGuard(request, { scope: "memories-delete" });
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
    return NextResponse.json({ ok: false, error: "Missing memory id." }, { status: 400 });
  }

  const { data: existing, error: lookupError } = await admin
    .from("memories")
    .select("title, caption, image_path")
    .eq("id", id)
    .maybeSingle();

  if (lookupError) {
    return NextResponse.json(
      { ok: false, error: "Could not verify memory before deletion." },
      { status: 500 },
    );
  }

  if (!existing) {
    return NextResponse.json(
      { ok: false, error: "Memory not found." },
      { status: 404 },
    );
  }

  const { error } = await admin.from("memories").delete().eq("id", id);
  if (error) {
    return NextResponse.json(
      { ok: false, error: "Could not delete memory." },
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
          area: "memories",
          entityType: "memory",
          entityId: id,
          summary: `Deleted memory "${String(existing.title || existing.caption || id)}" (storage cleanup failed).`,
        });
        return NextResponse.json(
          {
            ok: false,
            deleted: true,
            imagePreserved: false,
            imageRemoved: false,
            error:
              "Memory was removed, but its unused image could not be deleted from storage.",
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
    area: "memories",
    entityType: "memory",
    entityId: id,
    summary: `Deleted memory "${String(existing.title || existing.caption || id)}"${imagePreserved ? " (shared image preserved)" : ""}.`,
  });

  return NextResponse.json({
    ok: true,
    deleted: true,
    imagePreserved,
    imageRemoved,
  });
}
