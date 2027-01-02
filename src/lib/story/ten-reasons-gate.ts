import type { LoveReasonItem } from "./types";

const TEN_REASONS_SLOT_COUNT = 10;

/**
 * Guests may only enter Chapter 3 (Ten Reasons) when all 10 reason slots (1-10)
 * exist, are unique, contain non-empty personal copy, are not placeholders,
 * and are explicitly published.
 */
export function areAllTenReasonsPublished(
  reasons: readonly LoveReasonItem[] | null | undefined,
): boolean {
  if (!Array.isArray(reasons) || reasons.length !== TEN_REASONS_SLOT_COUNT) {
    return false;
  }

  const seenSlots = new Set<number>();

  for (const reason of reasons) {
    if (!reason || typeof reason !== "object") {
      return false;
    }
    if (reason.isPublished !== true || reason.isPlaceholder === true) {
      return false;
    }
    if (
      !Number.isInteger(reason.reasonNumber) ||
      reason.reasonNumber < 1 ||
      reason.reasonNumber > TEN_REASONS_SLOT_COUNT
    ) {
      return false;
    }
    if (seenSlots.has(reason.reasonNumber)) {
      return false;
    }
    if (
      typeof reason.title !== "string" ||
      reason.title.trim().length === 0 ||
      typeof reason.message !== "string" ||
      reason.message.trim().length === 0
    ) {
      return false;
    }

    seenSlots.add(reason.reasonNumber);
  }

  return seenSlots.size === TEN_REASONS_SLOT_COUNT;
}
