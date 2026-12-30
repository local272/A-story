export const STAGE_E_REQUIRED_MEMORIES = 19;

export type StageEArrivalPhase =
  | "locked"
  | "curtain-parting"
  | "revealed";

export interface StageEArrivalState {
  phase: StageEArrivalPhase;
  completedCount: number;
  allMemoriesCompleted: boolean;
  arrivalTriggered: boolean;
  curtainOpen: number;
  cameraBlend: number;
  skipped: boolean;
}

const NORMAL_REVEAL_DURATION_SEC = 3.6;
const REDUCED_REVEAL_DURATION_SEC = 0.45;

/**
 * Pure state machine governing the Stage E Grand Birthday Arrival & Cake Reveal.
 * - Requires all 19 memories to be completed AND the memory modal closed.
 * - Fires at most once (`arrivalTriggered` guard).
 * - Supports shortening/skipping without skipping the destination.
 * - Respects pause/resume and prefers-reduced-motion.
 */
export class StageEArrivalController {
  private completedOrders = new Set<number>();
  private modalOpen = false;
  private arrivalTriggered = false;
  private phase: StageEArrivalPhase = "locked";
  private elapsedSec = 0;
  private skipped = false;

  public markMemoryOpened(): void {
    this.modalOpen = true;
  }

  public markMemoryClosed(order: number): boolean {
    if (order >= 1 && order <= STAGE_E_REQUIRED_MEMORIES) {
      this.completedOrders.add(order);
    }
    this.modalOpen = false;
    return this.tryTriggerArrival();
  }

  public setModalOpen(open: boolean): void {
    this.modalOpen = open;
  }

  public getCompletedOrders(): ReadonlySet<number> {
    return this.completedOrders;
  }

  public canTriggerArrival(): boolean {
    return (
      !this.arrivalTriggered &&
      !this.modalOpen &&
      this.completedOrders.size >= STAGE_E_REQUIRED_MEMORIES
    );
  }

  public tryTriggerArrival(): boolean {
    if (!this.canTriggerArrival()) {
      return false;
    }
    this.arrivalTriggered = true;
    this.phase = "curtain-parting";
    this.elapsedSec = 0;
    return true;
  }

  public skipArrival(): boolean {
    if (this.phase === "locked") return false;
    if (this.phase === "revealed") return true;
    this.skipped = true;
    this.phase = "revealed";
    return true;
  }

  public update(dt: number, paused: boolean, prefersReduced: boolean): void {
    if (paused || this.phase !== "curtain-parting") return;
    const duration = prefersReduced
      ? REDUCED_REVEAL_DURATION_SEC
      : NORMAL_REVEAL_DURATION_SEC;
    this.elapsedSec = Math.min(duration, this.elapsedSec + Math.max(0, dt));
    if (this.elapsedSec >= duration) {
      this.phase = "revealed";
    }
  }

  public getState(prefersReduced = false): StageEArrivalState {
    const duration = prefersReduced
      ? REDUCED_REVEAL_DURATION_SEC
      : NORMAL_REVEAL_DURATION_SEC;
    const rawProgress =
      this.phase === "locked"
        ? 0
        : this.phase === "revealed"
          ? 1
          : Math.min(1, this.elapsedSec / duration);

    // Smoothstep easing for curtain parting & camera blend
    const eased = rawProgress * rawProgress * (3 - 2 * rawProgress);
    const cameraBlend =
      this.phase === "curtain-parting" && !prefersReduced
        ? Math.sin(rawProgress * Math.PI)
        : 0;

    return {
      phase: this.phase,
      completedCount: this.completedOrders.size,
      allMemoriesCompleted: this.completedOrders.size >= STAGE_E_REQUIRED_MEMORIES,
      arrivalTriggered: this.arrivalTriggered,
      curtainOpen: eased,
      cameraBlend,
      skipped: this.skipped,
    };
  }
}
