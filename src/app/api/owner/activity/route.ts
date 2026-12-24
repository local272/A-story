import { NextResponse } from "next/server";
import { requireOwnerApiUser } from "@/lib/auth/guards";
import { isMissingActivityTableError } from "@/lib/owner/activity-log";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;

export async function GET(request: Request) {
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

  const url = new URL(request.url);
  const pageParam = Number(url.searchParams.get("page") ?? "1");
  const pageSizeParam = Number(url.searchParams.get("pageSize") ?? String(DEFAULT_PAGE_SIZE));
  const area = url.searchParams.get("area")?.trim() || "";
  const action = url.searchParams.get("action")?.trim() || "";
  const q = url.searchParams.get("q")?.trim() || "";
  const status = url.searchParams.get("status")?.trim() || "";
  const dateFrom = url.searchParams.get("from")?.trim() || "";
  const dateTo = url.searchParams.get("to")?.trim() || "";

  const page = Number.isFinite(pageParam) && pageParam >= 1 ? Math.floor(pageParam) : 1;
  const pageSize =
    Number.isFinite(pageSizeParam) && pageSizeParam >= 1
      ? Math.min(Math.floor(pageSizeParam), MAX_PAGE_SIZE)
      : DEFAULT_PAGE_SIZE;

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = admin
    .from("owner_activity_log")
    .select("id, owner_id, owner_email, action, area, entity_type, entity_id, summary, created_at", {
      count: "exact",
    })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (area && area !== "all") {
    query = query.eq("area", area);
  }
  if (action && action !== "all") {
    query = query.eq("action", action);
  }
  if (status === "failed") {
    query = query.ilike("summary", "[FAILED]%");
  }
  if (q) {
    const safeQ = q.replace(/[%_,()]/g, " ").trim().slice(0, 80);
    if (safeQ) {
      query = query.ilike("summary", `%${safeQ}%`);
    }
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) {
    query = query.gte("created_at", `${dateFrom}T00:00:00.000Z`);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
    query = query.lte("created_at", `${dateTo}T23:59:59.999Z`);
  }

  const { data, error, count } = await query;

  if (error) {
    if (isMissingActivityTableError(error)) {
      return NextResponse.json({
        ok: true,
        migrationPending: true,
        entries: [],
        pagination: {
          page: 1,
          pageSize,
          total: 0,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
        },
      });
    }
    return NextResponse.json(
      { ok: false, error: "Could not load owner activity log." },
      { status: 500 },
    );
  }

  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return NextResponse.json({
    ok: true,
    migrationPending: false,
    entries: (data ?? []).map((row) => ({
      id: String(row.id),
      ownerId: String(row.owner_id),
      ownerEmail: row.owner_email ? String(row.owner_email) : null,
      action: String(row.action),
      area: String(row.area),
      entityType: String(row.entity_type),
      entityId: row.entity_id ? String(row.entity_id) : null,
      summary: String(row.summary),
      createdAt: String(row.created_at),
    })),
    pagination: {
      page,
      pageSize,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  });
}
