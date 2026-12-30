import type { StageHPhase } from "@/lib/ch13-world/stage-h-exhibition";

export const CH13_COMPLETION_SLUG = "birthday-cake";

export type Ch13CompletionPhase =
  | "dedication"
  | "saving"
  | "save-error"
  | "completed"
  | "returning";

export interface Ch13CompletionState {
  phase: Ch13CompletionPhase;
  errorMessage: string | null;
  completionRecorded: boolean;
  canReturn: boolean;
}

export interface Ch13CompletionControllerOptions {
  isChapterCompleted?: boolean;
  ownerPreview?: boolean;
  onCompleted?: (slug: string) => boolean | void;
  onReturn?: () => void;
}

/**
 * Pure, idempotent state machine for Chapter 13 completion on the Final Dedication card.
 * - Rejects completion during any stage prior to `"dedication"`.
 * - Fires `onCompleted("birthday-cake")` at most once per successful save.
 * - Respects `isChapterCompleted` and `ownerPreview` (never writes guest progression).
 * - Preserves the dedication and supports retry when `onCompleted` returns `false` or throws.
 */
export class Ch13CompletionController {
  private phase: Ch13CompletionPhase = "dedication";
  private errorMessage: string | null = null;
  private completionRecorded = false;
  private inFlight = false;
  private returnTriggered = false;

  private readonly isChapterCompleted: boolean;
  private readonly ownerPreview: boolean;
  private readonly onCompleted?: (slug: string) => boolean | void;
  private readonly onReturn?: () => void;

  public constructor(options: Ch13CompletionControllerOptions = {}) {
    this.isChapterCompleted = Boolean(options.isChapterCompleted);
    this.ownerPreview = Boolean(options.ownerPreview);
    this.onCompleted = options.onCompleted;
    this.onReturn = options.onReturn;
    if (this.isChapterCompleted) {
      this.completionRecorded = true;
    }
  }

  public getState(): Ch13CompletionState {
    return {
      phase: this.phase,
      errorMessage: this.errorMessage,
      completionRecorded: this.completionRecorded,
      canReturn: this.phase === "completed",
    };
  }

  public confirmCompletion(stageHPhase: StageHPhase): Ch13CompletionState {
    if (stageHPhase !== "dedication") {
      return this.getState();
    }

    if (
      this.inFlight ||
      this.phase === "saving" ||
      this.phase === "completed" ||
      this.phase === "returning"
    ) {
      return this.getState();
    }

    if (this.ownerPreview || this.isChapterCompleted || this.completionRecorded) {
      this.phase = "completed";
      this.errorMessage = null;
      return this.getState();
    }

    this.inFlight = true;
    this.phase = "saving";
    this.errorMessage = null;

    try {
      const saved = this.onCompleted?.(CH13_COMPLETION_SLUG);
      if (saved === false) {
        this.inFlight = false;
        this.phase = "save-error";
        this.errorMessage =
          "Could not save your birthday surprise. Please try again.";
        return this.getState();
      }

      this.inFlight = false;
      this.completionRecorded = true;
      this.phase = "completed";
      this.errorMessage = null;
      return this.getState();
    } catch {
      this.inFlight = false;
      this.phase = "save-error";
      this.errorMessage =
        "Could not save your birthday surprise. Please try again.";
      return this.getState();
    }
  }

  public returnToGarden(): Ch13CompletionState {
    if (this.phase !== "completed" || this.returnTriggered) {
      return this.getState();
    }
    this.returnTriggered = true;
    this.phase = "returning";
    this.onReturn?.();
    return this.getState();
  }
}
