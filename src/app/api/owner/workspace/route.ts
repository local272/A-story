import { NextResponse } from "next/server";
import { requireOwnerApiUser } from "@/lib/auth/guards";
import { requireOwnerMutationGuard } from "@/lib/owner/api-guard";
import {
  isMissingSettingsRelationError,
} from "@/lib/owner/design-settings";
import {
  DEFAULT_GLOBAL_DESIGN_SETTINGS,
  validateGlobalDesignSettings,
} from "@/lib/owner/design-tokens";
import {
  DEFAULT_OWNER_WORKSPACE_PREFERENCES,
  validateOwnerWorkspacePreferences,
} from "@/lib/owner/workspace-prefs";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const owner = await requireOwnerApiUser();
  if (!owner) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({
      ok: true,
      preferences: DEFAULT_OWNER_WORKSPACE_PREFERENCES,
      migrationPending: true,
    });
  }

  const { data, error } = await admin
    .from("site_design_settings")
    .select("settings")
    .eq("id", "global")
    .maybeSingle();

  if (error) {
    return NextResponse.json({
      ok: true,
      preferences: DEFAULT_OWNER_WORKSPACE_PREFERENCES,
      migrationPending: isMissingSettingsRelationError(error, "site_design_settings"),
    });
  }

  const rawSettings =
    data?.settings &&
    typeof data.settings === "object" &&
    !Array.isArray(data.settings)
      ? (data.settings as Record<string, unknown>)
      : {};

  const checked = validateOwnerWorkspacePreferences(
    rawSettings.ownerWorkspace ?? DEFAULT_OWNER_WORKSPACE_PREFERENCES,
  );

  return NextResponse.json({
    ok: true,
    preferences: checked.ok ? checked.data : DEFAULT_OWNER_WORKSPACE_PREFERENCES,
    migrationPending: false,
  });
}

export async function PUT(request: Request) {
  const guard = await requireOwnerMutationGuard(request, {
    scope: "workspace-prefs",
  });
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
    preferences?: unknown;
  } | null;

  const validated = validateOwnerWorkspacePreferences(
    body?.preferences ?? body,
  );
  if (!validated.ok) {
    return NextResponse.json(
      { ok: false, error: validated.error },
      { status: 400 },
    );
  }

  const { data: existingRow, error: readErr } = await admin
    .from("site_design_settings")
    .select("settings")
    .eq("id", "global")
    .maybeSingle();

  if (readErr && isMissingSettingsRelationError(readErr, "site_design_settings")) {
    return NextResponse.json(
      {
        ok: false,
        migrationPending: true,
        error: "Site settings migration is not applied yet.",
      },
      { status: 503 },
    );
  }

  const existingObj =
    existingRow?.settings &&
    typeof existingRow.settings === "object" &&
    !Array.isArray(existingRow.settings)
      ? (existingRow.settings as Record<string, unknown>)
      : {};

  const {
    plannedChapters,
    ownerWorkspace: _ignored,
    ...designOnly
  } = existingObj;
  void _ignored;

  const designCheck = validateGlobalDesignSettings(designOnly);
  const baseDesign = designCheck.ok
    ? designCheck.data
    : { ...DEFAULT_GLOBAL_DESIGN_SETTINGS };

  const merged = {
    ...baseDesign,
    ...(plannedChapters !== undefined ? { plannedChapters } : {}),
    ownerWorkspace: validated.data,
  };

  const { error } = await admin
    .from("site_design_settings")
    .upsert(
      {
        id: "global",
        settings: merged,
        updated_by: owner.id,
      },
      { onConflict: "id" },
    );

  if (error) {
    return NextResponse.json(
      { ok: false, error: "Could not save workspace preferences." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    preferences: validated.data,
  });
}
