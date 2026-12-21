// Completion-event contracts for Phase 1.
// Proposed event names are suggestions only. They are not claims that these
// events already exist or are wired to guest-facing progression.

export type PresentationCompletionEventName =
  | "chapter-1:timeline-final-state-finished"
  | "chapter-2:gallery-final-state-finished"
  | "chapter-14:celebration-aftermath-finished"
  | "chapter-15:dedication-closing-moment-finished"
  | "chapter-16:recap-closing-beat-finished"
  | "chapter-17:proposal-closing-hold-finished";

export interface CompletionEventConditions {
  /** Required, valid, configured content has loaded and passed validation. */
  contentValid: boolean;
  /** The actual final UI state has been reached. */
  finalUiStateReached: boolean;
  /** The final transition into that state has completed. */
  finalTransitionCompleted: boolean;
}

export function isCompletionEventReady(conditions: CompletionEventConditions): boolean {
  return (
    conditions.contentValid &&
    conditions.finalUiStateReached &&
    conditions.finalTransitionCompleted
  );
}

// Empty, unavailable, malformed or error-only content must never satisfy this.
export function hasValidContent(contentValid: boolean): boolean {
  return contentValid === true;
}
