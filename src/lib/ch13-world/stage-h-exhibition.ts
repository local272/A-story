export const STAGE_H_MEMORY_COUNT = 19;
export const STAGE_H_BLACKOUT_HOLD_SEC = 2.0;

export type StageHPhase =
  | "locked"
  | "blackout-fade-in"
  | "blackout-hold"
  | "transitioning"
  | "exploring"
  | "dedication";

export interface StageHState {
  phase: StageHPhase;
  unlocked: boolean;
  blackoutOpacity: number;
  blackoutHoldElapsedSec: number;
  transitionProgress: number;
  nightBlend: number;
  dedicationBlend: number;
  visitedCount: number;
  visitedOrders: number[];
  total: number;
  modalOpen: boolean;
}

export const STAGE_H_DEDICATION_PLACEHOLDER = {
  eyebrow: "Final Dedication · Editable Placeholder",
  heading: "[Dedication Heading — Owner-Editable Placeholder]",
  message:
    "[Main Dedication Placeholder — Replace with the owner-approved personal birthday message.]",
  closing: "[Optional Closing Line — Owner-Editable Placeholder]",
} as const;

const BLACKOUT_FADE_IN_NORMAL_SEC = 0.55;
const BLACKOUT_FADE_IN_REDUCED_SEC = 0.2;
const REVEAL_NORMAL_SEC = 2.4;
const REVEAL_REDUCED_SEC = 0.45;
const DEDICATION_NORMAL_SEC = 1.6;
const DEDICATION_REDUCED_SEC = 0.25;

/**
 * Pure state machine governing Stage H (Cake-Centered Memory Reveal & Final Dedication).
 * - Remains strictly locked until Stage G completes (19/19 candles extinguished).
 * - Enforces a full-viewport fade to absolute black, an exact 2.0s complete blackout
 *   (even under reduced-motion, respecting pause), and a gradual reveal.
 * - Reuses the same 19 memory IDs/orders from Stage D without creating a second dataset.
 */
export class StageHExhibitionController {
  private phase: StageHPhase = "locked";
  private stageGReady = false;
  private blackoutOpacity = 0;
  private blackoutHoldElapsedSec = 0;
  private transitionProgress = 0;
  private dedicationBlend = 0;
  private modalOpen = false;
  private readonly visitedSet = new Set<number>();

  public syncGate(stageGCompleted: boolean): void {
    this.stageGReady = stageGCompleted;
  }

  public enterExhibition(): boolean {
    if (!this.stageGReady || this.phase !== "locked") {
      return false;
    }
    this.phase = "blackout-fade-in";
    this.blackoutOpacity = 0;
    this.blackoutHoldElapsedSec = 0;
    this.transitionProgress = 0;
    return true;
  }

  public enterDedication(): boolean {
    if (this.phase !== "exploring") {
      return false;
    }
    this.phase = "dedication";
    this.dedicationBlend = 0;
    return true;
  }

  public markMemoryOpened(order: number): void {
    this.modalOpen = true;
    if (order >= 1 && order <= STAGE_H_MEMORY_COUNT) {
      this.visitedSet.add(order);
    }
  }

  public markMemoryClosed(): void {
    this.modalOpen = false;
  }

  public update(dt: number, paused: boolean, prefersReduced: boolean): void {
    if (paused || this.phase === "locked") return;
    const safeDt = Math.max(0, dt);

    if (this.phase === "blackout-fade-in") {
      const dur = prefersReduced
        ? BLACKOUT_FADE_IN_REDUCED_SEC
        : BLACKOUT_FADE_IN_NORMAL_SEC;
      this.blackoutOpacity = Math.min(1, this.blackoutOpacity + safeDt / dur);
      if (this.blackoutOpacity >= 1) {
        this.blackoutOpacity = 1;
        this.blackoutHoldElapsedSec = 0;
        this.phase = "blackout-hold";
      }
      return;
    }

    if (this.phase === "blackout-hold") {
      this.blackoutOpacity = 1;
      this.blackoutHoldElapsedSec += safeDt;
      if (this.blackoutHoldElapsedSec >= STAGE_H_BLACKOUT_HOLD_SEC) {
        this.blackoutHoldElapsedSec = STAGE_H_BLACKOUT_HOLD_SEC;
        this.phase = "transitioning";
        this.transitionProgress = 0;
      }
      return;
    }

    if (this.phase === "transitioning") {
      const dur = prefersReduced ? REVEAL_REDUCED_SEC : REVEAL_NORMAL_SEC;
      this.transitionProgress = Math.min(1, this.transitionProgress + safeDt / dur);
      this.blackoutOpacity = Math.max(0, 1 - this.transitionProgress * 1.6);
      if (this.transitionProgress >= 1) {
        this.blackoutOpacity = 0;
        this.phase = "exploring";
      }
      return;
    }

    if (this.phase === "dedication") {
      const dur = prefersReduced ? DEDICATION_REDUCED_SEC : DEDICATION_NORMAL_SEC;
      this.dedicationBlend = Math.min(1, this.dedicationBlend + safeDt / dur);
    }
  }

  public getState(): StageHState {
    const isDreamNight =
      this.phase === "blackout-hold" ||
      this.phase === "transitioning" ||
      this.phase === "exploring" ||
      this.phase === "dedication";
    return {
      phase: this.phase,
      unlocked: this.stageGReady,
      blackoutOpacity: this.blackoutOpacity,
      blackoutHoldElapsedSec: this.blackoutHoldElapsedSec,
      transitionProgress: this.transitionProgress,
      nightBlend: isDreamNight ? 1 : 0,
      dedicationBlend: this.dedicationBlend,
      visitedCount: this.visitedSet.size,
      visitedOrders: Array.from(this.visitedSet),
      total: STAGE_H_MEMORY_COUNT,
      modalOpen: this.modalOpen,
    };
  }
}
