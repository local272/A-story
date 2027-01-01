import {
  STAGE_E_REQUIRED_MEMORIES,
  type StageEArrivalPhase,
} from "./stage-e-arrival.ts";
import { STAGE_F_CANDLE_COUNT } from "./stage-f-candles.ts";
import type { StageGWishPhase } from "./stage-g-wish.ts";
import type { StageHPhase } from "./stage-h-exhibition.ts";

export type Chapter13GuidanceStage =
  | "exploring-start"
  | "exploring-progress"
  | "memory-nearby"
  | "archway-locked"
  | "archway-opening"
  | "archway-unlocked"
  | "candles-lighting"
  | "wish-pause"
  | "candles-blowout"
  | "exhibition-ready"
  | "exhibition-transition"
  | "exhibition-exploring"
  | "dedication";

export interface Chapter13GuidanceInput {
  arrivalPhase: StageEArrivalPhase;
  completedCount: number;
  completedMemoryOrders?: readonly number[];
  nearestMemoryOrder: number | null;
  nearLockedArchway: boolean;
  insideDestination: boolean;
  litCandlesCount: number;
  wishPhase: StageGWishPhase;
  extinguishedCount: number;
  stageHPhase: StageHPhase;
  modalOpen: boolean;
}

export interface Chapter13GuidanceResult {
  stage: Chapter13GuidanceStage;
  text: string;
}

/**
 * Pure, spoiler-free, context-sensitive guidance resolver for Chapter 13
 * across Stages A–L2. Never reveals future stages prematurely.
 */
export function resolveChapter13Guidance(
  input: Chapter13GuidanceInput,
): Chapter13GuidanceResult | null {
  if (input.modalOpen) {
    return null;
  }

  if (
    input.stageHPhase === "blackout-fade-in" ||
    input.stageHPhase === "blackout-hold"
  ) {
    return null;
  }

  if (input.stageHPhase === "dedication") {
    return {
      stage: "dedication",
      text: "Take a quiet moment with your dedication, then confirm below when you're ready.",
    };
  }

  if (input.stageHPhase === "exploring") {
    if (input.nearestMemoryOrder !== null) {
      return {
        stage: "exhibition-exploring",
        text: `Memory ${input.nearestMemoryOrder} is nearby. Tap Open Memory (or press Enter) to revisit it, or tap Final Dedication above.`,
      };
    }
    return {
      stage: "exhibition-exploring",
      text: "Walk around the cake to revisit your memories, or tap Final Dedication above when you're ready.",
    };
  }

  if (input.stageHPhase === "transitioning") {
    return {
      stage: "exhibition-transition",
      text: "A quiet moment — your memories are gathering around the cake.",
    };
  }

  if (input.wishPhase === "completed") {
    return {
      stage: "exhibition-ready",
      text: "Your birthday wish is held. Tap Enter Second Memory Exhibition below when you're ready.",
    };
  }

  if (input.wishPhase === "blowing-out" && input.insideDestination) {
    const left = Math.max(0, STAGE_F_CANDLE_COUNT - input.extinguishedCount);
    return {
      stage: "candles-blowout",
      text: `Tap each lit flame or select 1–19 below (or press Enter) to blow out all candles (${left} left).`,
    };
  }

  if (input.wishPhase === "wish-pause" && input.insideDestination) {
    return {
      stage: "wish-pause",
      text: "All 19 candles are aglow. Take a quiet moment to make your birthday wish…",
    };
  }

  if (
    input.arrivalPhase === "revealed" &&
    input.insideDestination &&
    input.wishPhase === "locked"
  ) {
    const left = Math.max(0, STAGE_F_CANDLE_COUNT - input.litCandlesCount);
    return {
      stage: "candles-lighting",
      text: `Tap a candle on the cake or select 1–19 below (or press Enter) to light all 19 candles (${left} left).`,
    };
  }

  if (input.arrivalPhase === "revealed" && !input.insideDestination) {
    return {
      stage: "archway-unlocked",
      text: "The archway is open. Walk forward across the bridge into the celebration.",
    };
  }

  if (input.arrivalPhase === "curtain-parting") {
    return {
      stage: "archway-opening",
      text: "All 19 memories are complete — the archway is opening. Watch the reveal or tap Skip Reveal.",
    };
  }

  const remaining = Math.max(
    0,
    STAGE_E_REQUIRED_MEMORIES - input.completedCount,
  );
  const nearestIsUncompleted =
    input.nearestMemoryOrder !== null &&
    !(input.completedMemoryOrders ?? []).includes(input.nearestMemoryOrder);

  if (nearestIsUncompleted && input.nearestMemoryOrder !== null) {
    return {
      stage: "memory-nearby",
      text: `Memory ${input.nearestMemoryOrder} is ready. Tap Open Memory (or press Enter) to view it, then close it to count it.`,
    };
  }

  if (input.nearLockedArchway && remaining > 0) {
    return {
      stage: "archway-locked",
      text: `The archway is still sealed. Open all 19 memories along the path to unlock it (${remaining} left).`,
    };
  }

  if (input.completedCount === 0) {
    return {
      stage: "exploring-start",
      text: "Move along the path (WASD/Arrows or joystick) and drag to look around. Approach any glowing frame.",
    };
  }

  return {
    stage: "exploring-progress",
    text: `Keep following the path to discover the remaining glowing memories (${remaining} left).`,
  };
}
