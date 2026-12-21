"use client";

import { Lock } from "lucide-react";

// Presentational only. Shows chapter numbers and lock icons only.
// No titles, descriptions or content. Gated by the enabled prop.
// Default is disabled so it never appears in the normal guest experience.

interface MysteryPreviewsProps {
  enabled?: boolean;
  lockedChapterNumbers: number[];
  ariaLabel?: string;
}

export function MysteryPreviews({
  enabled = false,
  lockedChapterNumbers,
  ariaLabel = "Locked chapters",
}: MysteryPreviewsProps) {
  if (!enabled) return null;

  return (
    <div
      aria-label={ariaLabel}
      className="flex flex-wrap items-center gap-3"
    >
      {lockedChapterNumbers.map((number) => (
        <span
          key={number}
          className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/25 bg-white/80 px-3 py-1 text-xs font-medium text-ink-700"
        >
          <Lock className="h-3 w-3 text-rose-400" aria-hidden="true" />
          {number}
        </span>
      ))}
    </div>
  );
}
