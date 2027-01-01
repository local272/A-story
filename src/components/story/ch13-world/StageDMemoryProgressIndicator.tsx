"use client";

import {
  buildMemoryProgressItems,
  formatRemainingMemoriesLabel,
} from "@/lib/ch13-world/memory-progress";
import { STAGE_E_REQUIRED_MEMORIES } from "@/lib/ch13-world/stage-e-arrival";

interface StageDMemoryProgressIndicatorProps {
  completedOrders: readonly number[];
}

/**
 * Compact 19-memory progress indicator for Chapter 13's Stage D journey.
 * Reflects the existing StageEArrivalController completion state without
 * introducing a separate progression system.
 */
export function StageDMemoryProgressIndicator({
  completedOrders,
}: StageDMemoryProgressIndicatorProps) {
  const items = buildMemoryProgressItems(completedOrders);
  const completedCount = items.filter((item) => item.completed).length;
  const remainingCount = Math.max(0, STAGE_E_REQUIRED_MEMORIES - completedCount);
  const allCompleted = remainingCount === 0;
  const remainingLabel = formatRemainingMemoriesLabel(completedCount);

  return (
    <div
      role="region"
      aria-label="19-memory progress"
      data-ch13-memory-progress=""
      data-completed-count={completedCount}
      data-remaining-count={remainingCount}
      className="pointer-events-auto mx-auto flex w-full max-w-2xl flex-col gap-1.5 rounded-2xl border border-rose-300/45 bg-white/88 px-3 py-2 shadow-sm backdrop-blur-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
        <span
          data-ch13-remaining-label=""
          className="font-sans text-[11px] font-semibold tracking-wide text-rose-600"
        >
          {remainingLabel}
        </span>
        {!allCompleted ? (
          <span
            data-ch13-archway-reminder=""
            className="font-sans text-[11px] text-ink-600"
          >
            Open all 19 memories to unlock the archway.
          </span>
        ) : null}
      </div>

      <ol className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5">
        {items.map((item) => (
          <li key={item.order}>
            <span
              aria-label={`Memory ${item.order}: ${
                item.completed ? "completed" : "not yet completed"
              }`}
              data-memory-pill={item.order}
              data-memory-completed={item.completed ? "true" : "false"}
              className={`inline-flex h-5 w-5 items-center justify-center rounded-full border-[1.5px] font-sans text-[10px] font-semibold tabular-nums transition-colors sm:h-6 sm:w-6 sm:text-[11px] ${
                item.completed
                  ? "border-emerald-500/85 bg-emerald-50/90 text-emerald-700"
                  : "border-red-500/85 bg-red-50/80 text-red-700 motion-safe:animate-pulse"
              }`}
            >
              {item.order}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
