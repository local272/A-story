"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, Image as ImageIcon, X } from "lucide-react";
import type { MemoryItem } from "@/lib/story/types";

const PLACEHOLDER_MEMORIES: MemoryItem[] = [
  {
    id: "ph-mem-1",
    title: "[Placeholder Memory 01]",
    caption: "[Placeholder — Your caption here]",
    description: "[Placeholder — Upload photographs in the Owner Studio.]",
    memoryDate: "[Date]",
    imagePath: "",
    imageUrl: null,
    sortOrder: 1,
    isPublished: false,
    isPlaceholder: true,
  },
  {
    id: "ph-mem-2",
    title: "[Placeholder Memory 02]",
    caption: "[Placeholder — A favorite moment]",
    description: "[Placeholder — Published photos will appear as Polaroids.]",
    memoryDate: "[Date]",
    imagePath: "",
    imageUrl: null,
    sortOrder: 2,
    isPublished: false,
    isPlaceholder: true,
  },
  {
    id: "ph-mem-3",
    title: "[Placeholder Memory 03]",
    caption: "[Placeholder — Little keepsake note]",
    description: "[Placeholder — Tap any photo to open it full screen.]",
    memoryDate: "[Date]",
    imagePath: "",
    imageUrl: null,
    sortOrder: 3,
    isPublished: false,
    isPlaceholder: true,
  },
  {
    id: "ph-mem-4",
    title: "[Placeholder Memory 04]",
    caption: "[Placeholder — Saved for your story]",
    description: "[Placeholder — Protected in private Supabase Storage.]",
    memoryDate: "[Date]",
    imagePath: "",
    imageUrl: null,
    sortOrder: 4,
    isPublished: false,
    isPlaceholder: true,
  },
];

const TILTS = ["-rotate-2", "rotate-1", "-rotate-1", "rotate-2"];

interface MemoriesGalleryExperienceProps {
  items: MemoryItem[];
}

export function MemoriesGalleryExperience({
  items,
}: MemoriesGalleryExperienceProps) {
  const prefersReduced = useReducedMotion();
  const displayItems = items.length > 0 ? items : PLACEHOLDER_MEMORIES;
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const activeItem =
    selectedIndex !== null ? (displayItems[selectedIndex] ?? null) : null;

  const showPrev = useCallback(() => {
    setSelectedIndex((prev) =>
      prev === null
        ? null
        : (prev - 1 + displayItems.length) % displayItems.length,
    );
  }, [displayItems.length]);

  const showNext = useCallback(() => {
    setSelectedIndex((prev) =>
      prev === null ? null : (prev + 1) % displayItems.length,
    );
  }, [displayItems.length]);

  useEffect(() => {
    if (selectedIndex === null) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setSelectedIndex(null);
      } else if (event.key === "ArrowLeft") {
        showPrev();
      } else if (event.key === "ArrowRight") {
        showNext();
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [selectedIndex, showPrev, showNext]);

  return (
    <>
      <div className="mx-auto grid w-full max-w-4xl gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {displayItems.map((item, idx) => {
          const tilt = TILTS[idx % TILTS.length];
          return (
            <motion.button
              key={item.id}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              aria-label={`Open photograph: ${item.caption || item.title || `Memory ${idx + 1}`}`}
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{
                duration: prefersReduced ? 0.2 : 0.5,
                delay: prefersReduced ? 0 : Math.min(idx * 0.06, 0.24),
              }}
              whileHover={prefersReduced ? undefined : { y: -4, rotate: 0 }}
              whileTap={{ scale: 0.97 }}
              className={`group cursor-pointer rounded-2xl border border-rose-400/20 bg-white/92 p-3.5 pb-5 text-left shadow-[0_16px_36px_-18px_rgba(159,59,92,0.28)] transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 ${tilt}`}
            >
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-cream-100">
                {item.imageUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={item.imageUrl}
                    alt={item.caption || item.title || "Memory photograph"}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center border border-dashed border-rose-400/30 p-4 text-center text-ink-500">
                    <ImageIcon className="mb-2 h-7 w-7 text-rose-400/70" />
                    <span className="text-[11px] uppercase tracking-[0.18em]">
                      {item.title || "[Placeholder Photo]"}
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-3.5 px-1 text-center">
                <p className="font-display text-lg italic leading-snug text-ink-900">
                  {item.caption || item.title || "[Untitled Memory]"}
                </p>
                {item.memoryDate ? (
                  <p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-rose-500/80">
                    {item.memoryDate}
                  </p>
                ) : null}
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Immersive Photograph Lightbox */}
      <AnimatePresence>
        {activeItem ? (
          <motion.div
            key="memory-lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.15 : 0.25 }}
            role="dialog"
            aria-modal="true"
            aria-label={activeItem.title || activeItem.caption || "Photograph"}
            onClick={() => setSelectedIndex(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/55 p-4 backdrop-blur-md sm:p-8"
          >
            <motion.div
              initial={
                prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.94 }
              }
              animate={{ opacity: 1, scale: 1 }}
              exit={
                prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }
              }
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="relative flex w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-rose-400/25 bg-cream-50 p-4 shadow-2xl sm:p-6"
            >
              <button
                type="button"
                onClick={() => setSelectedIndex(null)}
                aria-label="Close photograph"
                className="absolute right-4 top-4 z-10 flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border border-rose-400/25 bg-white/90 text-ink-700 shadow-sm transition hover:text-rose-500"
              >
                <X className="h-5 w-5" />
              </button>

              <div className="relative flex max-h-[62dvh] w-full items-center justify-center overflow-hidden rounded-2xl bg-cream-100">
                {activeItem.imageUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={activeItem.imageUrl}
                    alt={activeItem.caption || activeItem.title || "Memory"}
                    className="max-h-[62dvh] w-auto rounded-2xl object-contain"
                  />
                ) : (
                  <div className="flex aspect-[4/3] w-full flex-col items-center justify-center p-8 text-center text-ink-500">
                    <ImageIcon className="mb-2 h-10 w-10 text-rose-400/70" />
                    <p className="text-xs uppercase tracking-[0.2em]">
                      {activeItem.title}
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-4 text-center">
                {activeItem.memoryDate ? (
                  <p className="text-xs uppercase tracking-[0.2em] text-rose-500">
                    {activeItem.memoryDate}
                  </p>
                ) : null}
                <h2 className="mt-1 font-display text-2xl font-medium text-ink-900">
                  {activeItem.caption || activeItem.title}
                </h2>
                {activeItem.description ? (
                  <p className="mt-2 text-sm leading-relaxed text-ink-700">
                    {activeItem.description}
                  </p>
                ) : null}
              </div>

              <div className="mt-5 flex items-center justify-between">
                <button
                  type="button"
                  onClick={showPrev}
                  aria-label="Previous photograph"
                  className="inline-flex min-h-[48px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/25 bg-white px-4 py-2 text-xs font-medium text-ink-700 transition hover:border-rose-400/60 hover:text-rose-600"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </button>
                <span className="text-xs text-ink-500">
                  {(selectedIndex ?? 0) + 1} / {displayItems.length}
                </span>
                <button
                  type="button"
                  onClick={showNext}
                  aria-label="Next photograph"
                  className="inline-flex min-h-[48px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/25 bg-white px-4 py-2 text-xs font-medium text-ink-700 transition hover:border-rose-400/60 hover:text-rose-600"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
