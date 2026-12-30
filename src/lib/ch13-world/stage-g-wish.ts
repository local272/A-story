export const STAGE_G_CANDLE_COUNT = 19;

export type StageGWishPhase =
  | "locked"
  | "wish-pause"
  | "blowing-out"
  | "completed";

export type CandleExtinguishPhase = "lit" | "extinguishing" | "extinguished";

export interface CandleBlowoutRuntime {
  index: number;
  phase: CandleExtinguishPhase;
  /** 0 = still lit, 0..0.42 = bend & shrink, 0.25..1 = smoke wisp, 1 = extinguished */
  blowProgress: number;
  driftSign: number;
  driftPhase: number;
}

export interface StageGWishState {
  phase: StageGWishPhase;
  total: number;
  extinguishedCount: number;
  allExtinguished: boolean;
  readyForNextStage: boolean;
  wishBlend: number;
  extinguishedIndices: number[];
  candles: readonly CandleBlowoutRuntime[];
}

const WISH_PAUSE_NORMAL_SEC = 2.2;
const WISH_PAUSE_REDUCED_SEC = 0.35;
const BLOWOUT_NORMAL_SEC = 0.9;
const BLOWOUT_REDUCED_SEC = 0.16;

/**
 * Pure state machine governing Stage G:
 * - Unlocks only when Stage F reaches 19/19 lit candles.
 * - Runs a brief cinematic birthday-wish pause before individual blowout.
 * - Allows extinguishing all 19 candles in any order without microphone access.
 * - Prevents duplicate counts and blocks candle relighting once Stage G begins.
 * - Marks Stage G complete at 19/19 extinguished without auto-entering Stage H.
 */
export class StageGWishController {
  private phase: StageGWishPhase = "locked";
  private wishElapsed = 0;
  private wishBlend = 0;
  private readonly slots: CandleBlowoutRuntime[];
  private readonly extinguishedSet = new Set<number>();

  constructor() {
    this.slots = Array.from({ length: STAGE_G_CANDLE_COUNT }, (_, index) => ({
      index,
      phase: "lit",
      blowProgress: 0,
      driftSign: index % 2 === 0 ? 1 : -1,
      driftPhase: index * 0.85,
    }));
  }

  public syncFromCandles(allLit: boolean): void {
    if (this.phase === "locked" && allLit) {
      this.phase = "wish-pause";
      this.wishElapsed = 0;
      this.wishBlend = 0;
    }
  }

  public beginBlowout(): boolean {
    if (this.phase !== "wish-pause") return false;
    this.phase = "blowing-out";
    this.wishBlend = 1;
    return true;
  }

  public extinguishCandle(index: number, isCandleLit: boolean): boolean {
    if (this.phase === "wish-pause") {
      this.phase = "blowing-out";
      this.wishBlend = 1;
    }
    if (this.phase !== "blowing-out") return false;
    if (!Number.isInteger(index) || index < 0 || index >= STAGE_G_CANDLE_COUNT) {
      return false;
    }
    if (!isCandleLit || this.extinguishedSet.has(index)) {
      return false;
    }

    this.extinguishedSet.add(index);
    const slot = this.slots[index];
    slot.phase = "extinguishing";
    slot.blowProgress = 0.05;
    return true;
  }

  public extinguishNextLit(isCandleLit: (index: number) => boolean): number | null {
    for (const slot of this.slots) {
      if (!this.extinguishedSet.has(slot.index) && isCandleLit(slot.index)) {
        if (this.extinguishCandle(slot.index, true)) {
          return slot.index;
        }
      }
    }
    return null;
  }

  public isExtinguished(index: number): boolean {
    return this.extinguishedSet.has(index);
  }

  public update(dt: number, paused: boolean, prefersReduced: boolean): void {
    if (paused || this.phase === "locked") return;
    const safeDt = Math.max(0, dt);

    if (this.phase === "wish-pause") {
      const pauseDur = prefersReduced
        ? WISH_PAUSE_REDUCED_SEC
        : WISH_PAUSE_NORMAL_SEC;
      this.wishElapsed = Math.min(pauseDur, this.wishElapsed + safeDt);
      this.wishBlend = pauseDur > 0 ? this.wishElapsed / pauseDur : 1;
      if (this.wishElapsed >= pauseDur) {
        this.phase = "blowing-out";
        this.wishBlend = 1;
      }
      return;
    }

    const blowDur = prefersReduced ? BLOWOUT_REDUCED_SEC : BLOWOUT_NORMAL_SEC;
    const step = safeDt / blowDur;
    let allAnimDone = this.extinguishedSet.size >= STAGE_G_CANDLE_COUNT;

    for (const slot of this.slots) {
      if (slot.phase === "extinguishing") {
        slot.blowProgress = Math.min(1, slot.blowProgress + step);
        if (slot.blowProgress >= 1) {
          slot.blowProgress = 1;
          slot.phase = "extinguished";
        } else {
          allAnimDone = false;
        }
      }
    }

    if (this.phase === "blowing-out" && allAnimDone) {
      this.phase = "completed";
    }
  }

  public getState(): StageGWishState {
    return {
      phase: this.phase,
      total: STAGE_G_CANDLE_COUNT,
      extinguishedCount: this.extinguishedSet.size,
      allExtinguished: this.extinguishedSet.size >= STAGE_G_CANDLE_COUNT,
      readyForNextStage: this.phase === "completed",
      wishBlend: this.wishBlend,
      extinguishedIndices: Array.from(this.extinguishedSet),
      candles: this.slots,
    };
  }
}
