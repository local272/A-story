import { NextResponse } from "next/server";
import { requireOwnerApiUser } from "@/lib/auth/guards";
import { requireOwnerMutationGuard } from "@/lib/owner/api-guard";
import {
  extractMediaPathsFromPayload,
  isMediaPathInUse,
} from "@/lib/media/path-usage";
import {
  STORY_MEDIA_PATH_ERROR,
  isValidStoryMediaPath,
} from "@/lib/media/storage-path";
import { recordOwnerActivity } from "@/lib/owner/activity-log";
import { STORY_MEDIA_BUCKET } from "@/lib/story/data";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

interface MediaUsageRef {
  type: "timeline" | "memory" | "chapter";
  id: string;
  title: string;
}

const DEFAULT_PAGE_SIZE = 24;
const MAX_PAGE_SIZE = 60;
const MAX_FOLDER_SCAN = 200;

export async function GET(request: Request) {
  const owner = await requireOwnerApiUser();
  if (!owner) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized." },
      { status: 401 },
    );
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Database is not configured." },
      { status: 503 },
    );
  }

  const url = new URL(request.url);
  const pageParam = Number(url.searchParams.get("page") ?? "1");
  const pageSizeParam = Number(url.searchParams.get("pageSize") ?? String(DEFAULT_PAGE_SIZE));
  const folderParam = url.searchParams.get("folder");
  const filterParam = url.searchParams.get("filter");

  const page = Number.isFinite(pageParam) && pageParam >= 1 ? Math.floor(pageParam) : 1;
  const pageSize =
    Number.isFinite(pageSizeParam) && pageSizeParam >= 1
      ? Math.min(Math.floor(pageSizeParam), MAX_PAGE_SIZE)
      : DEFAULT_PAGE_SIZE;
  const folderFilter =
    folderParam === "memories" || folderParam === "timeline" ? folderParam : "all";
  const usageFilter =
    filterParam === "used" || filterParam === "unused" ? filterParam : "all";
  const searchQuery = (url.searchParams.get("q") ?? "").trim().toLowerCase();

  const [memoriesFilesRes, timelineFilesRes, timelineRowsRes, memoryRowsRes, chapterRowsRes] =
    await Promise.all([
      admin.storage.from(STORY_MEDIA_BUCKET).list("memories", {
        limit: MAX_FOLDER_SCAN,
        sortBy: { column: "created_at", order: "desc" },
      }),
      admin.storage.from(STORY_MEDIA_BUCKET).list("timeline", {
        limit: MAX_FOLDER_SCAN,
        sortBy: { column: "created_at", order: "desc" },
      }),
      admin.from("timeline_events").select("id, title, image_path"),
      admin.from("memories").select("id, title, caption, image_path"),
      admin
        .from("chapter_content")
        .select("id, chapter_slug, status, payload")
        .in("status", ["draft", "published", "archived"]),
    ]);

  if (memoriesFilesRes.error || timelineFilesRes.error) {
    return NextResponse.json(
      { ok: false, error: "Could not list media from storage." },
      { status: 500 },
    );
  }

  const chapterTableMissing =
    Boolean(chapterRowsRes.error) &&
    (chapterRowsRes.error?.code === "42P01" ||
      chapterRowsRes.error?.code === "PGRST205" ||
      (chapterRowsRes.error?.message ?? "").toLowerCase().includes("chapter_content"));

  // Fail closed: never report assets as "unused" if database usage checks failed.
  if (
    timelineRowsRes.error ||
    memoryRowsRes.error ||
    (chapterRowsRes.error && !chapterTableMissing)
  ) {
    return NextResponse.json(
      {
        ok: false,
        usageChecked: false,
        error:
          "Could not verify media usage against the database. Assets are hidden to prevent unsafe deletion.",
      },
      { status: 500 },
    );
  }

  const usageMap = new Map<string, MediaUsageRef[]>();
  for (const row of timelineRowsRes.data ?? []) {
    if (!row.image_path) continue;
    const key = String(row.image_path);
    const list = usageMap.get(key) ?? [];
    list.push({
      type: "timeline",
      id: String(row.id),
      title: String(row.title ?? "Timeline event"),
    });
    usageMap.set(key, list);
  }
  for (const row of memoryRowsRes.data ?? []) {
    if (!row.image_path) continue;
    const key = String(row.image_path);
    const list = usageMap.get(key) ?? [];
    list.push({
      type: "memory",
      id: String(row.id),
      title: String(row.title || row.caption || "Memory photo"),
    });
    usageMap.set(key, list);
  }
  if (!chapterTableMissing) {
    for (const row of chapterRowsRes.data ?? []) {
      const refs = extractMediaPathsFromPayload(row.payload);
      for (const refPath of refs) {
        const list = usageMap.get(refPath) ?? [];
        list.push({
          type: "chapter",
          id: `${String(row.chapter_slug)}:${String(row.status)}:${String(row.id)}`,
          title: `${String(row.chapter_slug)} (${String(row.status)})`,
        });
        usageMap.set(refPath, list);
      }
    }
  }

  const rawEntries: Array<{
    path: string;
    folder: "memories" | "timeline";
    name: string;
    createdAt: string | null;
    sizeBytes: number | null;
    usedBy: MediaUsageRef[];
  }> = [];

  if (folderFilter === "all" || folderFilter === "memories") {
    for (const file of memoriesFilesRes.data ?? []) {
      if (!file.name || file.name.endsWith("/")) continue;
      const path = `memories/${file.name}`;
      rawEntries.push({
        path,
        folder: "memories",
        name: file.name,
        createdAt: file.created_at ?? null,
        sizeBytes:
          typeof (file.metadata as { size?: unknown } | null)?.size === "number"
            ? (file.metadata as { size: number }).size
            : null,
        usedBy: usageMap.get(path) ?? [],
      });
    }
  }

  if (folderFilter === "all" || folderFilter === "timeline") {
    for (const file of timelineFilesRes.data ?? []) {
      if (!file.name || file.name.endsWith("/")) continue;
      const path = `timeline/${file.name}`;
      rawEntries.push({
        path,
        folder: "timeline",
        name: file.name,
        createdAt: file.created_at ?? null,
        sizeBytes:
          typeof (file.metadata as { size?: unknown } | null)?.size === "number"
            ? (file.metadata as { size: number }).size
            : null,
        usedBy: usageMap.get(path) ?? [],
      });
    }
  }

  rawEntries.sort((a, b) => {
    const aTime = a.createdAt ? Date.parse(a.createdAt) : 0;
    const bTime = b.createdAt ? Date.parse(b.createdAt) : 0;
    return bTime - aTime;
  });

  const totalCount = rawEntries.length;
  const unusedCount = rawEntries.filter((e) => e.usedBy.length === 0).length;
  const usedCount = totalCount - unusedCount;

  const filtered = rawEntries.filter((entry) => {
    if (usageFilter === "used" && entry.usedBy.length === 0) return false;
    if (usageFilter === "unused" && entry.usedBy.length > 0) return false;
    if (searchQuery) {
      const inName = entry.name.toLowerCase().includes(searchQuery);
      const inPath = entry.path.toLowerCase().includes(searchQuery);
      const inRefs = entry.usedBy.some((u) =>
        u.title.toLowerCase().includes(searchQuery),
      );
      if (!inName && !inPath && !inRefs) return false;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const pageEntries = filtered.slice(start, start + pageSize);

  const paths = pageEntries.map((entry) => entry.path);
  const signedMap = new Map<string, string>();
  let signedUrlFailures = 0;

  if (paths.length > 0) {
    const { data: signed, error: signedError } = await admin.storage
      .from(STORY_MEDIA_BUCKET)
      .createSignedUrls(paths, 3600);
    if (signedError) {
      signedUrlFailures = paths.length;
    } else {
      for (const entry of signed ?? []) {
        if (entry.path && entry.signedUrl) {
          signedMap.set(entry.path, entry.signedUrl);
        } else {
          signedUrlFailures += 1;
        }
      }
    }
  }

  const assets = pageEntries.map((entry) => ({
    ...entry,
    signedUrl: signedMap.get(entry.path) ?? null,
    signedUrlError: !signedMap.has(entry.path),
  }));

  const maybeTruncated =
    (memoriesFilesRes.data?.length ?? 0) >= MAX_FOLDER_SCAN ||
    (timelineFilesRes.data?.length ?? 0) >= MAX_FOLDER_SCAN;

  return NextResponse.json({
    ok: true,
    usageChecked: true,
    assets,
    summary: {
      total: totalCount,
      used: usedCount,
      unused: unusedCount,
      filteredTotal: filtered.length,
      signedUrlFailures,
      maybeTruncated,
    },
    pagination: {
      page: safePage,
      pageSize,
      totalPages,
      hasNextPage: safePage < totalPages,
      hasPrevPage: safePage > 1,
    },
  });
}

export async function DELETE(request: Request) {
  const guard = await requireOwnerMutationGuard(request, { scope: "media-delete" });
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
    path?: unknown;
  } | null;
  const path = typeof body?.path === "string" ? body.path.trim() : "";

  if (!isValidStoryMediaPath(path)) {
    return NextResponse.json(
      { ok: false, error: STORY_MEDIA_PATH_ERROR },
      { status: 400 },
    );
  }

  const reserveRes = await admin.rpc("reserve_media_deletion", {
    p_path: path,
    p_owner_id: owner.id,
  });

  const rpcMissing =
    Boolean(reserveRes.error) &&
    (reserveRes.error?.code === "PGRST202" ||
      reserveRes.error?.code === "42883" ||
      (reserveRes.error?.message ?? "").toLowerCase().includes("reserve_media_deletion"));

  let reservationActive = false;

  if (!reserveRes.error) {
    const row = Array.isArray(reserveRes.data) ? reserveRes.data[0] : reserveRes.data;
    if (!row?.reserved) {
      const reason = String(row?.reason ?? "in_use");
      const msg =
        reason === "already_reserved"
          ? "This image is already reserved for deletion by another request."
          : "This image is still referenced by saved or archived content and cannot be deleted.";
      return NextResponse.json(
        { ok: false, reason, error: msg },
        { status: 409 },
      );
    }
    reservationActive = true;
  } else if (rpcMissing) {
    // Fallback only when the reservation migration has not been applied yet.
    if (await isMediaPathInUse(admin, path)) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "This image is still used by a timeline event, memory, or chapter version (or usage could not be verified) and cannot be deleted.",
        },
        { status: 409 },
      );
    }
  } else {
    return NextResponse.json(
      { ok: false, error: "Could not reserve media object for safe deletion." },
      { status: 500 },
    );
  }

  const { error } = await admin.storage.from(STORY_MEDIA_BUCKET).remove([path]);
  if (error) {
    if (reservationActive) {
      await admin.rpc("finalize_media_deletion", {
        p_path: path,
        p_success: false,
        p_error: error.message || "Storage removal failed.",
      });
    }
    return NextResponse.json(
      {
        ok: false,
        retryable: true,
        reservationStatus: reservationActive ? "delete_failed" : "none",
        error: "Could not remove the image from storage. You can safely retry deletion.",
      },
      { status: 500 },
    );
  }

  if (reservationActive) {
    await admin.rpc("finalize_media_deletion", {
      p_path: path,
      p_success: true,
      p_error: null,
    });
  }

  await recordOwnerActivity(admin, {
    ownerId: owner.id,
    ownerEmail: owner.email,
    action: "media_delete",
    area: "media",
    entityType: "storage_object",
    entityId: path,
    summary: `Removed unused storage image "${path}".`,
  });

  return NextResponse.json({
    ok: true,
    reservationApplied: reservationActive,
  });
}
