// In-memory, simulated progression store for Phase 1.
// This is never connected to real guest state. It exists for build and test only.

import type {
  ChapterProgressionState,
  ProgressionStore,
} from "./types";

export function createSimulatedProgressionStore(): ProgressionStore {
  const state = new Map<string, ChapterProgressionState>();

  function ensure(chapterSlug: string): ChapterProgressionState {
    let current = state.get(chapterSlug);
    if (!current) {
      current = { chapterProgress: {}, chapterCompleted: false };
      state.set(chapterSlug, current);
    }
    return current;
  }

  return {
    get(chapterSlug) {
      const current = state.get(chapterSlug);
      if (!current) return undefined;
      // Return a copy to avoid external mutation.
      return {
        chapterProgress: { ...current.chapterProgress },
        chapterCompleted: current.chapterCompleted,
      };
    },
    setProgress(chapterSlug, progress) {
      const current = ensure(chapterSlug);
      current.chapterProgress = { ...progress };
    },
    complete(chapterSlug) {
      const current = ensure(chapterSlug);
      // Idempotent: once true, stays true.
      current.chapterCompleted = true;
    },
    replay(chapterSlug) {
      const current = ensure(chapterSlug);
      // Replay may reset chapterProgress, but never revokes chapterCompleted.
      current.chapterProgress = {};
    },
    reset(chapterSlug) {
      state.delete(chapterSlug);
    },
    snapshot() {
      const result: Record<string, ChapterProgressionState> = {};
      for (const [slug, value] of state.entries()) {
        result[slug] = {
          chapterProgress: { ...value.chapterProgress },
          chapterCompleted: value.chapterCompleted,
        };
      }
      return result;
    },
  };
}
