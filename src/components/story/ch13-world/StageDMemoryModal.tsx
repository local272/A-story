"use client";

import { useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import type { StageDMemoryEntry } from "@/lib/ch13-world/stage-d-memories";
import { STAGE_D_MEMORY_COUNT } from "@/lib/ch13-world/stage-d-memories";

interface StageDMemoryModalProps {
  entry: StageDMemoryEntry | null;
  previewSrc: string | null;
  onClose: () => void;
}

/**
 * Enlarged photograph viewer for Stage D.
 * Keeps the 3D dream world subtly visible in the backdrop, supports Escape to close
 * without exiting the chapter, and respects prefers-reduced-motion.
 */
export function StageDMemoryModal({
  entry,
  previewSrc,
  onClose,
}: StageDMemoryModalProps) {
  const prefersReduced = Boolean(useReducedMotion());

  useEffect(() => {
    if (!entry) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [entry, onClose]);

  return (
    <AnimatePresence>
      {entry ? (
        <motion.div
          key={entry.id}
          role="dialog"
          aria-modal="true"
          aria-label={`Memory ${entry.order} of ${STAGE_D_MEMORY_COUNT}`}
          data-stage-d-modal=""
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReduced ? 0.12 : 0.25 }}
          onClick={onClose}
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#331a23]/40 p-4 backdrop-blur-sm sm:p-8"
        >
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }}
            transition={{ duration: prefersReduced ? 0.12 : 0.28, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-[2rem] border border-rose-300/45 bg-cream-50/95 p-4 shadow-[0_28px_70px_-24px_rgba(70,22,40,0.55)] sm:p-6"
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.2em] text-rose-500">
                Memory {entry.order} of {STAGE_D_MEMORY_COUNT}
              </p>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close memory"
                data-stage-d-modal-close=""
                className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border border-rose-300/45 bg-white text-ink-800 transition hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/75"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-2xl border border-rose-300/30 bg-blush-50">
              {previewSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewSrc}
                  alt={entry.alt || `Memory ${entry.order}`}
                  className="max-h-[64dvh] w-full object-contain"
                />
              ) : (
                <p className="p-8 text-center font-sans text-sm text-ink-700">
                  Memory {String(entry.order).padStart(2, "0")} · Keepsake unavailable
                </p>
              )}
            </div>

            {entry.caption ? (
              <p className="mt-3 text-center font-display text-base text-ink-800">
                {entry.caption}
              </p>
            ) : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
