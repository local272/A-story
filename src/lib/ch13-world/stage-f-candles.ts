export const STAGE_F_CANDLE_COUNT = 19;

export type CandlePhase = "unlit" | "sparking" | "lit";

export interface CandleSlotRuntime {
  index: number;
  order: number;
  phase: CandlePhase;
  /** 0 = unlit, 0..0.35 = wick glow + spark, 0.35..1 = flame growth, 1 = fully lit */
  progress: number;
}

export interface StageFCandleState {
  total: number;
  litCount: number;
  allLit: boolean;
  litIndices: number[];
  candles: readonly CandleSlotRuntime[];
}

const NORMAL_LIGHT_DURATION_SEC = 0.65;
const REDUCED_LIGHT_DURATION_SEC = 0.12;

/**
 * Pure state machine governing Stage F's 19 individual candle-lighting interactions.
 * - Tracks 19 independent candles (indices 0..18).
 * - Allows lighting in any order and prevents duplicate counting.
 * - Respects pause/resume and prefers-reduced-motion.
 * - Never triggers candle-blowing, chapter completion, or scene exit.
 */
export class StageFCandleController {
  private readonly slots: CandleSlotRuntime[];
  private readonly litSet = new Set<number>();

  constructor() {
    this.slots = Array.from({ length: STAGE_F_CANDLE_COUNT }, (_, index) => ({
      index,
      order: index + 1,
      phase: "unlit",
      progress: 0,
    }));
  }

  public lightCandle(index: number): boolean {
    if (!Number.isInteger(index) || index < 0 || index >= STAGE_F_CANDLE_COUNT) {
      return false;
    }
    if (this.litSet.has(index)) {
      return false;
    }
    this.litSet.add(index);
    const slot = this.slots[index];
    slot.phase = "sparking";
    slot.progress = 0.05;
    return true;
  }

  public lightNextUnlit(): number | null {
    for (const slot of this.slots) {
      if (!this.litSet.has(slot.index)) {
        this.lightCandle(slot.index);
        return slot.index;
      }
    }
    return null;
  }

  public isLit(index: number): boolean {
    return this.litSet.has(index);
  }

  public update(dt: number, paused: boolean, prefersReduced: boolean): void {
    if (paused) return;
    const duration = prefersReduced
      ? REDUCED_LIGHT_DURATION_SEC
      : NORMAL_LIGHT_DURATION_SEC;
    const step = Math.max(0, dt) / duration;
    if (step <= 0) return;

    for (const slot of this.slots) {
      if (slot.phase === "unlit" || slot.phase === "lit") continue;
      slot.progress = Math.min(1, slot.progress + step);
      if (slot.progress >= 1) {
        slot.progress = 1;
        slot.phase = "lit";
      }
    }
  }

  public getState(): StageFCandleState {
    return {
      total: STAGE_F_CANDLE_COUNT,
      litCount: this.litSet.size,
      allLit: this.litSet.size >= STAGE_F_CANDLE_COUNT,
      litIndices: Array.from(this.litSet),
      candles: this.slots,
    };
  }
}
