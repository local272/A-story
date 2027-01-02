"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import type { MemoryItem } from "@/lib/story/types";
import { MultilingualPortraitCanvas } from "@/components/story/MultilingualPortraitCanvas";

type Scene = 1 | 2 | 3 | 4;

const CHAPTER_SLUG = "memories-gallery";

function frameTitle(item: MemoryItem): string {
  return item.caption || item.title || "A kept photograph.";
}

function MemoryPhoto({
  item,
  emphasis = false,
}: {
  item: MemoryItem;
  emphasis?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  if (!item.imageUrl || failed) {
    return (
      <div className="flex min-h-[180px] w-full flex-col items-center justify-center gap-2 p-6 text-center text-ink-500">
        <ImageIcon className="h-7 w-7 text-rose-400/70" aria-hidden="true" />
        <span className="text-[11px] uppercase tracking-[0.18em]">
          {item.title || "A kept photograph."}
        </span>
      </div>
    );
  }

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={item.imageUrl}
      alt={frameTitle(item)}
      loading="lazy"
      decoding="async"
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
      className={`w-auto max-w-full rounded-xl object-contain transition-all duration-500 ease-out ${
        loaded ? "scale-100 opacity-100" : "scale-[0.985] opacity-0"
      } ${emphasis ? "max-h-[460px]" : "max-h-[360px]"}`}
    />
  );
}

function KeepsakeFrame({
  item,
  onOpen,
  emphasis = false,
}: {
  item: MemoryItem;
  onOpen?: () => void;
  emphasis?: boolean;
}) {
  const caption = frameTitle(item);
  const widthClass = emphasis
    ? "w-auto max-w-full sm:max-w-[520px]"
    : "w-auto max-w-full sm:max-w-[320px]";

  const frameBody = (
    <>
      <div className="flex w-full items-center justify-center overflow-hidden rounded-xl bg-cream-100/70 ring-1 ring-rose-400/15">
        <MemoryPhoto item={item} emphasis={emphasis} />
      </div>
      <div className="mt-3.5 px-2 text-center">
        <p
          className={`font-display font-medium leading-snug text-ink-900 ${
            emphasis ? "text-xl sm:text-2xl" : "text-base sm:text-lg"
          }`}
        >
          {caption}
        </p>
        {item.memoryDate ? (
          <p className="mt-1.5 text-[11px] uppercase tracking-[0.2em] text-rose-500/85">
            {item.memoryDate}
          </p>
        ) : null}
      </div>
    </>
  );

  if (!onOpen) {
    return (
      <div
        className={`${widthClass} editorial-frame min-w-[220px] rounded-xl p-4 pb-6`}
      >
        {frameBody}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Open photograph: ${caption}`}
      className={`${widthClass} editorial-frame group relative min-w-[220px] cursor-pointer overflow-hidden rounded-xl p-4 pb-6 text-left shadow-[0_18px_40px_-20px_rgba(120,45,70,0.28)] transition-all duration-500 hover:-translate-y-2 hover:border-rose-400/50 hover:shadow-[0_34px_64px_-24px_rgba(120,45,70,0.4)] focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70`}
    >
      {frameBody}
    </button>
  );
}

function ReturnButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-full border border-rose-400/30 bg-white/85 px-6 py-3 text-sm font-medium text-rose-600 shadow-[0_8px_22px_-10px_rgba(159,59,92,0.22)] transition hover:border-rose-400/60 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
    >
      Return to the garden
    </button>
  );
}

function SceneNav({
  onBack,
  backLabel,
  onNext,
  nextLabel,
}: {
  onBack: () => void;
  backLabel: string;
  onNext: () => void;
  nextLabel: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[48px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/25 bg-white/85 px-5 py-2.5 text-sm font-medium text-ink-700 transition hover:border-rose-400/60 hover:text-rose-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {backLabel}
      </button>
      <button
        type="button"
        onClick={onNext}
        className="inline-flex min-h-[48px] cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-6 py-2.5 text-sm font-semibold text-cream-50 shadow-[0_14px_34px_-10px_rgba(196,84,120,0.45)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
      >
        {nextLabel}
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

interface MemoriesGalleryExperienceProps {
  items: MemoryItem[];
  onCompleted?: (chapterSlug: string) => void;
  onReturn?: () => void;
}

export function MemoriesGalleryExperience({
  items,
  onCompleted,
  onReturn,
}: MemoriesGalleryExperienceProps) {
  const prefersReduced = useReducedMotion();
  const displayItems = items.filter((item) => !item.isPlaceholder);
  const hasPhotos = displayItems.length > 0;
  const [showPortraitIntro, setShowPortraitIntro] = useState(hasPhotos);
  const [scene, setScene] = useState<Scene>(1);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const completedRef = useRef(false);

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

  const goToScene = (next: Scene) => {
    setSelectedIndex(null);
    setScene(next);
  };

  // Each scene starts at the top so the return bar and scene heading remain
  // in view after a long scroll in the previous scene.
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [scene]);

  useEffect(() => {
    if (!showPortraitIntro) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setShowPortraitIntro(false);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [showPortraitIntro]);

  // Completion is recorded only from the Scene 4 confirmation, and only once.
  const handleConfirm = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    setConfirmed(true);
    onCompleted?.(CHAPTER_SLUG);
  };

  if (!hasPhotos) {
    return (
      <div className="mx-auto my-auto flex w-full max-w-md flex-col items-center gap-6 rounded-[2rem] border border-rose-400/25 bg-gradient-to-b from-cream-50/95 via-blush-100/75 to-blush-200/55 p-8 text-center shadow-[0_24px_55px_-22px_rgba(159,59,92,0.2)] backdrop-blur-md">
        <div className="relative flex h-44 w-36 -rotate-2 items-center justify-center rounded-2xl border border-rose-400/25 bg-cream-50/90 p-3 shadow-sm">
          <div className="flex h-full w-full items-center justify-center rounded-xl border border-dashed border-rose-400/35 bg-blush-100/70">
            <ImageIcon className="h-7 w-7 text-rose-400/80" aria-hidden="true" />
          </div>
        </div>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-rose-500">
            kept in bloom
          </p>
          <p className="mt-1.5 font-display text-2xl font-medium text-ink-900">
            The room is ready.
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-700">
            The photographs will make it complete.
          </p>
        </div>
        {onReturn ? <ReturnButton onClick={onReturn} /> : null}
      </div>
    );
  }

  // Featured anchor: the middle photograph in the existing order.
  const anchorIndex = Math.floor(displayItems.length / 2);
  const anchorItem = displayItems[anchorIndex] ?? displayItems[0];
  const supportItems = displayItems
    .filter((_, index) => index !== anchorIndex)
    .slice(0, 3);

  return (
    <>
      <AnimatePresence>
        {showPortraitIntro ? (
          <motion.div
            key="ch2-portrait-intro"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.15 : 0.4 }}
            className="fixed inset-0 z-40 flex min-h-dvh w-screen flex-col items-center justify-end overflow-hidden bg-[#090406] text-cream-50"
          >
            <MultilingualPortraitCanvas
              photoUrl={anchorItem?.imageUrl ?? null}
              prefersReduced={Boolean(prefersReduced)}
            />
            <div className="pointer-events-none absolute inset-x-4 top-4 z-20 flex items-center justify-between sm:inset-x-6">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/25 bg-black/55 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-100 backdrop-blur-md">
                <Sparkles className="h-3 w-3 text-amber-300" />
                60 Languages · Portrait
              </span>
            </div>
            <div className="relative z-20 mb-7 flex flex-col items-center gap-2 px-4 text-center sm:mb-8">
              <button
                type="button"
                onClick={() => setShowPortraitIntro(false)}
                className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-7 py-3 text-sm font-semibold text-cream-50 shadow-[0_14px_34px_-10px_rgba(196,84,120,0.55)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
              >
                Continue to Our Photos
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="text-[11px] text-amber-100/70">
                Move cursor or touch to illuminate · Click to enter Chapter 2
              </span>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={scene}
          initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
          transition={{
            duration: prefersReduced ? 0.15 : 0.45,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="relative mx-auto flex w-full max-w-5xl flex-col items-center"
        >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-6 -top-4 bottom-0 -z-10 rounded-[2.5rem] bg-[radial-gradient(ellipse_at_50%_18%,rgba(255,244,236,0.7),transparent_65%),radial-gradient(ellipse_at_50%_85%,rgba(250,208,223,0.28),transparent_68%)]"
        />
        {/* Subtle 4-scene progression dots + portrait replay */}
        <div className="mb-2 flex flex-wrap items-center justify-center gap-2.5">
          <div
            aria-label={`Scene ${scene} of 4`}
            className="flex items-center gap-2 rounded-full border border-rose-400/20 bg-white/80 px-3.5 py-1.5"
          >
          {([1, 2, 3, 4] as const).map((step) => (
            <span
              key={step}
              className={`h-2 rounded-full transition-all ${
                step === scene
                  ? "w-5 bg-rose-400"
                  : step < scene
                    ? "w-2 bg-rose-300/80"
                    : "w-2 bg-blush-200"
              }`}
            />
          ))}
          </div>
          <button
            type="button"
            onClick={() => setShowPortraitIntro(true)}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/25 bg-white/85 px-3 py-1 text-[11px] font-medium text-rose-600 transition hover:border-rose-400/50 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Replay 60-Lang Portrait
          </button>
        </div>
        {scene === 1 ? (
          <div className="flex w-full flex-col items-center gap-8 py-8">
            <KeepsakeFrame item={displayItems[0]} />
            <button
              type="button"
              onClick={() => goToScene(2)}
              className="inline-flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-7 py-3 text-sm font-semibold text-cream-50 shadow-[0_14px_34px_-10px_rgba(196,84,120,0.45)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
            >
              Open the kept moments.
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {scene === 2 ? (
          <div className="flex w-full flex-col items-center gap-8 py-6">
            <div className="flex w-full flex-wrap items-start justify-center gap-6 sm:gap-8">
              {displayItems.map((item, idx) => (
                <div
                  key={item.id}
                  className={
                    idx % 2 === 0
                      ? "sm:-translate-y-1.5"
                      : "sm:translate-y-2"
                  }
                >
                  <KeepsakeFrame
                    item={item}
                    onOpen={() => setSelectedIndex(idx)}
                  />
                </div>
              ))}
            </div>
            <SceneNav
              onBack={() => goToScene(1)}
              backLabel="Back"
              onNext={() => goToScene(3)}
              nextLabel="Continue"
            />
          </div>
        ) : null}

        {scene === 3 ? (
          <div className="flex w-full flex-col items-center gap-8 py-6">
            <p className="font-sans text-xs uppercase tracking-[0.22em] text-rose-500/80">
              The photographs together.
            </p>
            <div className="relative flex justify-center">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -inset-6 rounded-full bg-[radial-gradient(circle,rgba(251,224,204,0.45)_0%,rgba(250,208,223,0.22)_50%,transparent_75%)]"
              />
              <div className="relative">
                <KeepsakeFrame item={anchorItem} emphasis />
              </div>
            </div>
            {supportItems.length > 0 ? (
              <div className="flex w-full flex-wrap items-start justify-center gap-6 sm:gap-8">
                {supportItems.map((item, idx) => (
                  <div
                    key={item.id}
                    className={idx >= 2 ? "hidden sm:block" : undefined}
                  >
                    <KeepsakeFrame item={item} />
                  </div>
                ))}
              </div>
            ) : null}
            <SceneNav
              onBack={() => goToScene(2)}
              backLabel="Back"
              onNext={() => goToScene(4)}
              nextLabel="Continue"
            />
          </div>
        ) : null}

        {scene === 4 ? (
          <div className="flex w-full flex-col items-center gap-6 py-8">
            <div className="w-full max-w-[280px]">
              <KeepsakeFrame item={anchorItem} />
            </div>
            {confirmed ? (
              <p
                role="status"
                aria-live="polite"
                className="text-sm font-medium text-rose-600"
              >
                This chapter is saved.
              </p>
            ) : (
              <>
                <p className="text-sm text-ink-700">When you are ready.</p>
                <button
                  type="button"
                  onClick={handleConfirm}
                  className="inline-flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-7 py-3 text-sm font-semibold text-cream-50 shadow-[0_14px_34px_-10px_rgba(196,84,120,0.45)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
                >
                  I’ve explored these memories
                </button>
              </>
            )}
            {onReturn ? <ReturnButton onClick={onReturn} /> : null}
            {!confirmed ? (
              <button
                type="button"
                onClick={() => goToScene(3)}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium text-ink-700 transition hover:text-rose-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </button>
            ) : null}
          </div>
        ) : null}
        </motion.div>
      </AnimatePresence>

      {/* Immersive Photograph Lightbox */}
      <AnimatePresence>
        {activeItem ? (
          <motion.div
            key="memory-lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.12 : 0.25 }}
            role="dialog"
            aria-modal="true"
            aria-label={activeItem.title || activeItem.caption || "Photograph"}
            onClick={() => setSelectedIndex(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/55 p-4 sm:p-8 sm:backdrop-blur-sm"
          >
            <motion.div
              initial={
                prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95 }
              }
              animate={{ opacity: 1, scale: 1 }}
              exit={
                prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97 }
              }
              transition={{ duration: prefersReduced ? 0.12 : 0.28, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="relative flex w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-rose-400/25 bg-cream-50 p-4 shadow-[0_32px_72px_-20px_rgba(70,35,50,0.45)] sm:p-6"
            >
              <button
                type="button"
                onClick={() => setSelectedIndex(null)}
                aria-label="Close photograph"
                className="absolute right-4 top-4 z-10 flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border border-rose-400/25 bg-white/90 text-ink-700 shadow-sm transition hover:text-rose-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
              >
                <X className="h-5 w-5" />
              </button>

              <div className="relative flex max-h-[62dvh] w-full items-center justify-center overflow-hidden rounded-2xl bg-cream-100">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeItem.id}
                    initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.985 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: prefersReduced ? 0.1 : 0.22 }}
                    className="flex w-full items-center justify-center"
                  >
                    {activeItem.imageUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={activeItem.imageUrl}
                        alt={activeItem.caption || activeItem.title || "Memory"}
                        className="max-h-[62dvh] w-auto rounded-2xl object-contain"
                      />
                    ) : (
                      <div className="flex aspect-[4/3] w-full flex-col items-center justify-center p-8 text-center text-ink-500">
                        <ImageIcon
                          className="mb-2 h-10 w-10 text-rose-400/70"
                          aria-hidden="true"
                        />
                        <p className="text-xs uppercase tracking-[0.2em]">
                          {activeItem.title}
                        </p>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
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
                className="inline-flex min-h-[48px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/25 bg-white px-4 py-2 text-xs font-medium text-ink-700 transition hover:border-rose-400/60 hover:text-rose-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Previous
              </button>
              <span className="text-xs text-ink-500">
                {(selectedIndex ?? 0) + 1} / {displayItems.length}
              </span>
              <button
                type="button"
                onClick={showNext}
                aria-label="Next photograph"
                className="inline-flex min-h-[48px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/25 bg-white px-4 py-2 text-xs font-medium text-ink-700 transition hover:border-rose-400/60 hover:text-rose-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
              >
                Next
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
      </AnimatePresence>
    </>
  );
}
