import { NextResponse } from "next/server";
import { requireOwnerApiUser } from "@/lib/auth/guards";
import { STORY_MEDIA_BUCKET } from "@/lib/story/data";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const owner = await requireOwnerApiUser();
  if (!owner) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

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
    typeof body?.sortOrder === "number" ? Math.floor(body.sortOrder) : 0;
  const isPublished = Boolean(body?.isPublished);

  if (!imagePath) {
    return NextResponse.json(
      { ok: false, error: "A photograph is required." },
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
    },
  });
}

export async function PATCH(request: Request) {
  const owner = await requireOwnerApiUser();
  if (!owner) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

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

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (typeof body?.title === "string") updates.title = body.title.trim();
  if (typeof body?.caption === "string") updates.caption = body.caption.trim();
  if (typeof body?.description === "string")
    updates.description = body.description.trim();
  if (typeof body?.memoryDate === "string")
    updates.memory_date = body.memoryDate.trim();
  if (typeof body?.imagePath === "string" && body.imagePath.trim())
    updates.image_path = body.imagePath.trim();
  if (typeof body?.sortOrder === "number")
    updates.sort_order = Math.floor(body.sortOrder);
  if (typeof body?.isPublished === "boolean")
    updates.is_published = body.isPublished;

  const { data, error } = await admin
    .from("memories")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error || !data) {
    return NextResponse.json(
      { ok: false, error: "Could not update memory." },
      { status: 500 },
    );
  }

  const { data: signed } = await admin.storage
    .from(STORY_MEDIA_BUCKET)
    .createSignedUrl(String(data.image_path), 3600);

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
    },
  });
}

export async function DELETE(request: Request) {
  const owner = await requireOwnerApiUser();
  if (!owner) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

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

  const { data: existing } = await admin
    .from("memories")
    .select("image_path")
    .eq("id", id)
    .maybeSingle();

  const { error } = await admin.from("memories").delete().eq("id", id);
  if (error) {
    return NextResponse.json(
      { ok: false, error: "Could not delete memory." },
      { status: 500 },
    );
  }

  if (existing?.image_path) {
    await admin.storage
      .from(STORY_MEDIA_BUCKET)
      .remove([String(existing.image_path)]);
  }

  return NextResponse.json({ ok: true });
}
