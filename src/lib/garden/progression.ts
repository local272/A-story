import type { GardenChapterNode, GardenManifest } from "@/lib/garden/types";

/**
 * Guest progression for the garden.
 *
 * State is minimal and contains no private content. It lives in localStorage
 * so refreshes and return visits keep the guest's unlocks in this browser.
 * If storage is unavailable, the garden still works with in-memory defaults.
 */
export const CHAPTER_13_SLUG = "birthday-cake";
export const TEN_REASONS_TOTAL = 10;

/** Query form: /garden?specialSkip=13 */
export const SPECIAL_SKIP_QUERY_KEY = "specialSkip";
export const SPECIAL_SKIP_QUERY_VALUE = "13";

const GUEST_PROGRESSION_STORAGE_KEY = "ascu:guest-progression:v1";

let cachedGuestProgression: GuestProgressionState | null = null;
const progressionListeners = new Set<() => void>();

function emitGuestProgressionChange(): void {
  progressionListeners.forEach((listener) => listener());
}

export interface GuestProgressionState {
  completedChapterSlugs: string[];
  chapter13SpecialSkip: boolean;
  viewedReasonNumbers: number[];
}

export const EMPTY_GUEST_PROGRESSION: GuestProgressionState = {
  completedChapterSlugs: [],
  chapter13SpecialSkip: false,
  viewedReasonNumbers: [],
};

function sanitizeState(value: unknown): GuestProgressionState {
  if (!value || typeof value !== "object") {
    return { ...EMPTY_GUEST_PROGRESSION };
  }

  const record = value as Record<string, unknown>;
  const slugs = Array.isArray(record.completedChapterSlugs)
    ? record.completedChapterSlugs.filter(
        (slug): slug is string => typeof slug === "string" && slug.length > 0,
      )
    : [];
  const viewedReasonNumbers = Array.isArray(record.viewedReasonNumbers)
    ? record.viewedReasonNumbers.filter(
        (num): num is number =>
          typeof num === "number" &&
          Number.isInteger(num) &&
          num >= 1 &&
          num <= TEN_REASONS_TOTAL,
      )
    : [];

  return {
    completedChapterSlugs: Array.from(new Set(slugs)),
    chapter13SpecialSkip: record.chapter13SpecialSkip === true,
    viewedReasonNumbers: Array.from(new Set(viewedReasonNumbers)).sort(
      (a, b) => a - b,
    ),
  };
}

export function readGuestProgression(): GuestProgressionState {
  if (typeof window === "undefined") {
    return { ...EMPTY_GUEST_PROGRESSION };
  }

  try {
    const raw = window.localStorage.getItem(GUEST_PROGRESSION_STORAGE_KEY);
    if (!raw) return { ...EMPTY_GUEST_PROGRESSION };
    return sanitizeState(JSON.parse(raw));
  } catch {
    // Private mode, disabled storage or bad data must not block the garden.
    return { ...EMPTY_GUEST_PROGRESSION };
  }
}

export function writeGuestProgression(state: GuestProgressionState): boolean {
  if (typeof window === "undefined") return false;

  try {
    window.localStorage.setItem(
      GUEST_PROGRESSION_STORAGE_KEY,
      JSON.stringify(sanitizeState(state)),
    );
    return true;
  } catch {
    // Keep the in-memory state when storage is not available.
    return false;
  }
}

export function saveGuestProgression(state: GuestProgressionState): boolean {
  const next = sanitizeState(state);
  cachedGuestProgression = next;
  const persisted = writeGuestProgression(next);
  emitGuestProgressionChange();
  return persisted;
}

export function getGuestProgressionSnapshot(): GuestProgressionState {
  if (typeof window === "undefined") {
    return EMPTY_GUEST_PROGRESSION;
  }
  if (!cachedGuestProgression) {
    cachedGuestProgression = readGuestProgression();
  }
  return cachedGuestProgression;
}

export function getServerGuestProgressionSnapshot(): GuestProgressionState {
  return EMPTY_GUEST_PROGRESSION;
}

export function subscribeGuestProgression(listener: () => void): () => void {
  progressionListeners.add(listener);

  const onStorage = (event: StorageEvent) => {
    if (event.key !== GUEST_PROGRESSION_STORAGE_KEY) return;
    cachedGuestProgression = readGuestProgression();
    emitGuestProgressionChange();
  };
  window.addEventListener("storage", onStorage);

  return () => {
    progressionListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

// ---------------------------------------------------------------------------
// General guest progression helpers (chapter completion, viewed reasons).
// These are reusable by any chapter; the Two-Path feature uses completeChapter
// for Chapter 13 completion persistence only.
// ---------------------------------------------------------------------------

export function completeChapter(
  state: GuestProgressionState,
  chapterSlug: string,
): GuestProgressionState {
  if (state.completedChapterSlugs.includes(chapterSlug)) {
    return state;
  }

  return {
    ...state,
    completedChapterSlugs: [...state.completedChapterSlugs, chapterSlug],
  };
}

/**
 * Records one reason number in the durable viewed history for the first time
 * it is opened. Reopening an already-viewed reason returns the same state.
 */
export function recordViewedReason(
  state: GuestProgressionState,
  reasonNumber: number,
): GuestProgressionState {
  if (
    !Number.isInteger(reasonNumber) ||
    reasonNumber < 1 ||
    reasonNumber > TEN_REASONS_TOTAL ||
    state.viewedReasonNumbers.includes(reasonNumber)
  ) {
    return state;
  }

  return {
    ...state,
    viewedReasonNumbers: [...state.viewedReasonNumbers, reasonNumber].sort(
      (a, b) => a - b,
    ),
  };
}

// ---------------------------------------------------------------------------
// Two-Path Birthday Surprise: Chapter 13 capability and special-skip logic.
// This section is isolated from general progression. It only ever unlocks
// Chapter 13 and never bypasses sequential progression for other chapters.
// ---------------------------------------------------------------------------

/**
 * Special skip is deliberately narrow: only Chapter 13 can be unlocked by it.
 * It never opens any other chapter or bypasses sequential progression.
 */
export function applyChapter13SpecialSkip(
  state: GuestProgressionState,
  requestedChapter: string,
): GuestProgressionState {
  const isChapter13Request =
    requestedChapter === CHAPTER_13_SLUG ||
    requestedChapter === SPECIAL_SKIP_QUERY_VALUE ||
    requestedChapter === "chapter-13";

  if (!isChapter13Request || state.chapter13SpecialSkip) {
    return state;
  }

  return { ...state, chapter13SpecialSkip: true };
}

export function hasChapter13SpecialSkipRequest(search: string): boolean {
  try {
    const params = new URLSearchParams(search);
    const value = params.get(SPECIAL_SKIP_QUERY_KEY);
    return value === SPECIAL_SKIP_QUERY_VALUE || value === CHAPTER_13_SLUG;
  } catch {
    return false;
  }
}

/**
 * Returns the guest-visible, unlocked chapter slugs.
 *
 * Ordinary sequential progression walks ready chapters in order, excluding
 * Chapter 13. The first chapter is open, and each later chapter opens only
 * after the previous one is completed. Chapter 13 opens only through the
 * explicit special skip.
 */
export function getUnlockedGuestChapters(
  manifest: GardenManifest,
  state: GuestProgressionState,
): Set<string> {
  const sequentialChapters = manifest.chapters
    .filter(
      (chapter) =>
        chapter.contentStatus === "ready" && chapter.slug !== CHAPTER_13_SLUG,
    )
    .sort((a, b) => a.order - b.order);

  const completed = new Set(state.completedChapterSlugs);
  const unlocked = new Set<string>();

  for (const chapter of sequentialChapters) {
    if (unlocked.size === 0) {
      unlocked.add(chapter.slug);
      continue;
    }

    const previous = [...unlocked].at(-1);
    if (previous && completed.has(previous)) {
      unlocked.add(chapter.slug);
    }
  }

  if (state.chapter13SpecialSkip) {
    const chapter13 = manifest.chapters.find(
      (chapter) => chapter.slug === CHAPTER_13_SLUG && chapter.contentStatus === "ready",
    );
    if (chapter13) {
      unlocked.add(chapter13.slug);
    }
  }

  return unlocked;
}

/**
 * Owner preview keeps full visibility and never uses guest unlocks.
 * Guests see only ready chapters that are currently unlocked.
 */
export function getVisibleChapters(
  manifest: GardenManifest,
  role: "guest" | "owner",
  state: GuestProgressionState,
): GardenChapterNode[] {
  if (role === "owner") {
    return manifest.chapters;
  }

  const unlocked = getUnlockedGuestChapters(manifest, state);
  return manifest.chapters.filter(
    (chapter) =>
      chapter.contentStatus === "ready" && unlocked.has(chapter.slug),
  );
}
