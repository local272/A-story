import { STAGE_E_REQUIRED_MEMORIES } from "./stage-e-arrival.ts";

export interface MemoryProgressItem {
  order: number;
  completed: boolean;
}

export function buildMemoryProgressItems(
  completedOrders: readonly number[],
  total: number = STAGE_E_REQUIRED_MEMORIES,
): MemoryProgressItem[] {
  const completedSet = new Set(completedOrders);
  return Array.from({ length: total }, (_, idx) => {
    const order = idx + 1;
    return {
      order,
      completed: completedSet.has(order),
    };
  });
}

export function formatRemainingMemoriesLabel(
  completedCount: number,
  total: number = STAGE_E_REQUIRED_MEMORIES,
): string {
  const remaining = Math.max(0, total - completedCount);
  if (remaining === 0) return "All 19 memories opened";
  return `${remaining} ${remaining === 1 ? "memory" : "memories"} left`;
}
