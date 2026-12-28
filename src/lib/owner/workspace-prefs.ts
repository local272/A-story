export const PREFERRED_VIEWPORTS = [
  "desktop",
  "tablet-768",
  "mobile-390",
  "mobile-360",
] as const;
export type PreferredViewport = (typeof PREFERRED_VIEWPORTS)[number];

export interface OwnerWorkspacePreferences {
  favoriteChapters: string[];
  recentChapters: string[];
  pinnedShortcuts: string[];
  preferredViewport: PreferredViewport;
  savedSearchFilter: "all" | "published" | "draft";
  publishingReminders: string[];
}

export const DEFAULT_OWNER_WORKSPACE_PREFERENCES: OwnerWorkspacePreferences = {
  favoriteChapters: ["relationship-timeline", "memories-gallery"],
  recentChapters: [],
  pinnedShortcuts: ["publishing-command", "quality-checker", "media-library"],
  preferredViewport: "desktop",
  savedSearchFilter: "all",
  publishingReminders: [],
};

const EXCLUDED_PREF_SLUG = "birthday-cake";

function cleanStringList(raw: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed || trimmed.length > maxLen || trimmed === EXCLUDED_PREF_SLUG) {
      continue;
    }
    if (!out.includes(trimmed)) out.push(trimmed);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function validateOwnerWorkspacePreferences(
  input: unknown,
): { ok: true; data: OwnerWorkspacePreferences } | { ok: false; error: string } {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Workspace preferences must be an object." };
  }
  const obj = input as Record<string, unknown>;

  const preferredViewport =
    typeof obj.preferredViewport === "string" &&
    (PREFERRED_VIEWPORTS as readonly string[]).includes(obj.preferredViewport)
      ? (obj.preferredViewport as PreferredViewport)
      : DEFAULT_OWNER_WORKSPACE_PREFERENCES.preferredViewport;

  const savedSearchFilter =
    obj.savedSearchFilter === "published" || obj.savedSearchFilter === "draft"
      ? obj.savedSearchFilter
      : "all";

  return {
    ok: true,
    data: {
      favoriteChapters: cleanStringList(obj.favoriteChapters, 16, 60),
      recentChapters: cleanStringList(obj.recentChapters, 8, 60),
      pinnedShortcuts: cleanStringList(obj.pinnedShortcuts, 8, 60),
      preferredViewport,
      savedSearchFilter,
      publishingReminders: cleanStringList(obj.publishingReminders, 12, 140),
    },
  };
}
