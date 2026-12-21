// Isolated, simulated progression types.
// This module is for Phase 1 build/test only. It does not touch production
// guest state, cookies, Supabase, or real guest progress.

export type ChapterProgressValue = Record<string, unknown>;

export interface ChapterProgressionState {
  chapterProgress: ChapterProgressValue;
  chapterCompleted: boolean;
}

export interface ProgressionStore {
  get(chapterSlug: string): ChapterProgressionState | undefined;
  setProgress(chapterSlug: string, progress: ChapterProgressValue): void;
  complete(chapterSlug: string): void;
  replay(chapterSlug: string): void;
  reset(chapterSlug: string): void;
  snapshot(): Record<string, ChapterProgressionState>;
}

export interface CompletionGuardResult {
  canComplete: boolean;
  reason?: string;
}

export function canCompleteWithContent(contentValid: boolean, completionEventFired: boolean): CompletionGuardResult {
  if (!contentValid) {
    return { canComplete: false, reason: "required content is missing, empty, unavailable, malformed or error-only" };
  }
  if (!completionEventFired) {
    return { canComplete: false, reason: "completion event has not fired" };
  }
  return { canComplete: true };
}
