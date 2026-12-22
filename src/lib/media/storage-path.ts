/**
 * Strict server-side validation for private `story-media` object paths.
 *
 * Allowed prefixes: `timeline/` and `memories/`.
 * Rejects path traversal (`..`), backslashes, leading/trailing slashes,
 * query/fragment characters, empty segments, and disallowed characters.
 */

export const ALLOWED_MEDIA_FOLDERS = ["timeline", "memories"] as const;
export type AllowedMediaFolder = (typeof ALLOWED_MEDIA_FOLDERS)[number];

const SAFE_OBJECT_KEY_PATTERN =
  /^(timeline|memories)\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,200}\.(jpg|jpeg|png|webp|gif)$/i;

export function isValidStoryMediaPath(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed !== value) return false;
  if (trimmed.includes("..") || trimmed.includes("\\") || trimmed.includes("//")) {
    return false;
  }
  if (trimmed.startsWith("/") || trimmed.endsWith("/")) return false;
  if (trimmed.includes("?") || trimmed.includes("#") || trimmed.includes("%")) {
    return false;
  }
  return SAFE_OBJECT_KEY_PATTERN.test(trimmed);
}

export function getMediaFolderFromPath(
  path: string,
): AllowedMediaFolder | null {
  if (!isValidStoryMediaPath(path)) return null;
  if (path.startsWith("timeline/")) return "timeline";
  if (path.startsWith("memories/")) return "memories";
  return null;
}

export const STORY_MEDIA_PATH_ERROR =
  "Invalid media path. Only JPG, PNG, WebP, or GIF files inside timeline/ or memories/ are allowed.";
