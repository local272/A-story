"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Heart, RotateCcw, Sparkles } from "lucide-react";
import type { PhotoPuzzleContent } from "@/lib/adventures/types";

interface PhotoPuzzleExperienceProps {
  content: PhotoPuzzleContent;
  onCompleted?: (chapterSlug: string) => void;
}

const CHAPTER_SLUG = "photo-puzzle";
const COMPLETION_DELAY_MS = 620;
const HINT_VISIBLE_MS = 2600;

/** Fixed tray orders so the server and browser agree. */
const TRAY_ORDER_3 = [4, 1, 7, 0, 5, 2, 8, 3, 6];
const TRAY_ORDER_4 = [5, 10, 2, 13, 0, 15, 7, 8, 3, 12, 1, 14, 6, 11, 4, 9];

function slotBackgroundPosition(index: number, size: number): string {
  const col = index % size;
  const row = Math.floor(index / size);
  return `${(col / (size - 1)) * 100}% ${(row / (size - 1)) * 100}%`;
}

export function PhotoPuzzleExperience({
  content,
  onCompleted,
}: PhotoPuzzleExperienceProps) {
  const prefersReduced = useReducedMotion() ?? false;
  const size = content.gridSize === 4 ? 4 : 3;
  const total = size * size;
  const trayOrder = size === 4 ? TRAY_ORDER_4 : TRAY_ORDER_3;
  const bgSize = `${size * 100}% ${size * 100}%`;

  const [stage, setStage] = useState<"intro" | "puzzle">("intro");
  const [selected, setSelected] = useState<number | null>(null);
  const [placed, setPlaced] = useState<boolean[]>(() => Array(total).fill(false));
  const [placedCount, setPlacedCount] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [hintSlot, setHintSlot] = useState<number | null>(null);
  const [wrongSlot, setWrongSlot] = useState<number | null>(null);
  const [runId, setRunId] = useState(0);
  const [imageStatus, setImageStatus] = useState<"loading" | "loaded" | "error">(
    "loading",
  );
  const [imageKey, setImageKey] = useState(0);

  const placedRef = useRef<boolean[]>(Array(total).fill(false));
  const hintTimerRef = useRef<number | null>(null);
  const wrongTimerRef = useRef<number | null>(null);
  const completionTimerRef = useRef<number | null>(null);
  const completedRef = useRef(false);

  const clearTimers = useCallback(() => {
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    if (wrongTimerRef.current !== null) {
      window.clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = null;
    }
    if (completionTimerRef.current !== null) {
      window.clearTimeout(completionTimerRef.current);
      completionTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const resetPuzzle = useCallback(() => {
    clearTimers();
    placedRef.current = Array(total).fill(false);
    setPlaced(Array(total).fill(false));
    setPlacedCount(0);
    setSelected(null);
    setCompleted(false);
    setHintSlot(null);
    setWrongSlot(null);
  }, [clearTimers, total]);

  const start = useCallback(() => {
    resetPuzzle();
    setStage("puzzle");
  }, [resetPuzzle]);

  const replay = useCallback(() => {
    resetPuzzle();
    setRunId((prev) => prev + 1);
    setStage("puzzle");
  }, [resetPuzzle]);

  const showWrong = useCallback((slotId: number) => {
    setWrongSlot(slotId);
    if (wrongTimerRef.current !== null) {
      window.clearTimeout(wrongTimerRef.current);
    }
    wrongTimerRef.current = window.setTimeout(() => {
      setWrongSlot(null);
      wrongTimerRef.current = null;
    }, 520);
  }, []);

  const showHint = useCallback(() => {
    const firstUnplaced = placedRef.current.findIndex((value) => !value);
    if (firstUnplaced < 0) return;
    setHintSlot(firstUnplaced);
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
    }
    hintTimerRef.current = window.setTimeout(() => {
      setHintSlot(null);
      hintTimerRef.current = null;
    }, HINT_VISIBLE_MS);
  }, []);

  const attemptPlace = useCallback(
    (slotId: number, pieceId: number | null) => {
      if (placedRef.current[slotId]) return;
      if (pieceId === null) {
        setHintSlot(slotId);
        window.setTimeout(() => setHintSlot(null), 900);
        return;
      }
      if (pieceId !== slotId) {
        showWrong(slotId);
        return;
      }

      placedRef.current[slotId] = true;
      const nextCount = placedRef.current.filter(Boolean).length;
      setPlaced((prev) => {
        const next = [...prev];
        next[slotId] = true;
        return next;
      });
      setPlacedCount(nextCount);
      setSelected(null);
      setHintSlot(null);

      if (nextCount === total && !completionTimerRef.current) {
        completionTimerRef.current = window.setTimeout(() => {
          setCompleted(true);
          completionTimerRef.current = null;
          if (!completedRef.current && onCompleted) {
            completedRef.current = true;
            onCompleted(CHAPTER_SLUG);
          }
        }, prefersReduced ? 120 : COMPLETION_DELAY_MS);
      }
    },
    [onCompleted, prefersReduced, showWrong, total],
  );

  const place = useCallback(
    (slotId: number) => attemptPlace(slotId, selected),
    [attemptPlace, selected],
  );

  const handleDrop = useCallback(
    (event: DragEvent<HTMLButtonElement>, slotId: number) => {
      event.preventDefault();
      const pieceId = Number(event.dataTransfer.getData("text/plain"));
      if (Number.isNaN(pieceId)) return;
      attemptPlace(slotId, pieceId);
    },
    [attemptPlace],
  );

  const remaining = useMemo(
    () => trayOrder.filter((pieceId) => !placed[pieceId]),
    [placed, trayOrder],
  );

  const progress = Math.round((placedCount / total) * 100);
  const ease = [0.22, 1, 0.36, 1] as const;
  const fadeDuration = prefersReduced ? 0.18 : 0.42;

  const announcement = completed
    ? `${content.completedTitle} ${content.completedLine}`
    : `${placedCount} of ${total} ${content.placedLabel}.`;

  if (imageStatus === "loading") {
    return (
      <div className="mx-auto flex min-h-[40vh] w-full max-w-md flex-col items-center justify-center gap-4 text-center">
        <img
          key={imageKey}
          src={content.photoSrc}
          alt=""
          onLoad={() => setImageStatus("loaded")}
          onError={() => setImageStatus("error")}
          className="hidden"
        />
        <Sparkles className="h-5 w-5 animate-pulse text-rose-400" />
        <p className="font-sans text-sm text-ink-700">Loading your photo…</p>
      </div>
    );
  }

  if (imageStatus === "error") {
    return (
      <div className="mx-auto flex min-h-[40vh] w-full max-w-md flex-col items-center justify-center gap-4 text-center">
        <p className="font-sans text-sm text-ink-700">
          The photo could not be loaded.
        </p>
        <button
          type="button"
          onClick={() => {
            setImageStatus("loading");
            setImageKey((prev) => prev + 1);
          }}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-rose-500 px-6 py-2.5 text-sm font-semibold text-cream-50 transition hover:bg-rose-600"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="relative w-full overflow-hidden">
      <img
        key={`hidden-${imageKey}`}
        src={content.photoSrc}
        alt=""
        className="hidden"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-col px-4 pb-8 pt-5 sm:px-6">
        <AnimatePresence mode="wait" initial={false}>
          {stage === "intro" ? (
            <motion.div
              key="photo-puzzle-intro"
              initial={{ opacity: 0, y: prefersReduced ? 0 : 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: prefersReduced ? 0 : -10 }}
              transition={{ duration: fadeDuration, ease }}
              className="editorial-frame mx-auto mt-6 w-full max-w-xl rounded-[2rem] px-5 py-8 text-center sm:px-9 sm:py-10"
            >
              <div className="mx-auto h-36 w-36 overflow-hidden rounded-2xl border border-rose-400/20 shadow-sm sm:h-40 sm:w-40">
                <img
                  src={content.photoSrc}
                  alt={content.photoAlt}
                  className="h-full w-full object-cover"
                />
              </div>
              {content.isSampleContent ? (
                <p className="mt-4 flex w-fit mx-auto items-center gap-2 rounded-full border border-warm-300/45 bg-warm-200/45 px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-rose-600">
                  <Sparkles className="h-3 w-3 text-warm-300" />
                  Temporary placeholder photo
                </p>
              ) : null}
              <p className="mt-5 font-sans text-[11px] font-semibold uppercase tracking-[0.24em] text-rose-500 sm:text-xs">
                {content.eyebrow}
              </p>
              <h2 className="mt-1 font-display text-3xl font-medium leading-tight text-ink-900 sm:text-4xl">
                {content.title}
              </h2>
              <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-ink-700 sm:text-base">
                {content.intro}
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-[11px] uppercase tracking-[0.18em] text-rose-500/90">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/20 bg-white/80 px-3 py-1">
                  <Sparkles className="h-3 w-3 text-rose-400" />
                  {total} pieces ({size}×{size})
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/20 bg-white/80 px-3 py-1">
                  <Heart className="h-3 w-3 fill-rose-400 text-rose-400" />
                  no timer
                </span>
              </div>

              <button
                type="button"
                onClick={start}
                className="mt-7 inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-8 py-3 text-sm font-semibold text-cream-50 shadow-[0_16px_36px_-12px_rgba(196,84,120,0.5)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
              >
                <Heart className="h-4 w-4 fill-cream-50/80" />
                {content.startLabel}
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="photo-puzzle-board"
              initial={{ opacity: 0, y: prefersReduced ? 0 : 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: fadeDuration, ease }}
              className="mt-5 flex flex-col"
            >
              <div className="text-center">
                <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.24em] text-rose-500 sm:text-xs">
                  {content.eyebrow}
                </p>
                <h2 className="font-display text-2xl font-medium text-ink-900 sm:text-3xl">
                  {content.title}
                </h2>
              </div>

              <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-7">
                <div className="mx-auto w-full max-w-[420px]">
                  <div className="mb-2.5 flex items-center justify-between gap-3 px-1">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-rose-500">
                      {content.placedLabel}
                    </p>
                    <p className="text-[11px] font-semibold text-rose-600">
                      {placedCount}/{total}
                    </p>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={total}
                    aria-valuenow={placedCount}
                    aria-label={`${content.placedLabel}: ${placedCount} of ${total}`}
                    className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-white/70"
                  >
                    <motion.div
                      className="h-full rounded-full bg-gradient-to-r from-rose-400 to-warm-300"
                      initial={false}
                      animate={{ width: `${progress}%` }}
                      transition={{ duration: prefersReduced ? 0 : 0.45, ease }}
                    />
                  </div>

                  <div className="relative rounded-[26px] border border-rose-300/35 bg-[#fffdfb]/95 p-2.5 shadow-[0_24px_56px_-26px_rgba(159,59,92,0.42)]">
                    {completed ? (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -inset-4 -z-10 rounded-[34px] bg-[radial-gradient(circle,rgba(250,208,223,0.55)_0%,rgba(251,224,204,0.32)_52%,transparent_75%)]"
                      />
                    ) : null}
                    <div
                      key={`board-${runId}`}
                      className={`relative grid aspect-square w-full ${
                        size === 4 ? "grid-cols-4 grid-rows-4" : "grid-cols-3 grid-rows-3"
                      } transition-all duration-700 ${
                        completed ? "overflow-hidden rounded-2xl shadow-[0_12px_32px_-12px_rgba(196,84,120,0.45)]" : ""
                      }`}
                    >
                      {Array.from({ length: total }).map((_, slotId) => {
                        const filled = placed[slotId];
                        const isTarget = selected !== null;
                        const wrong = wrongSlot === slotId;
                        const highlighted = hintSlot === slotId;

                        return (
                          <button
                            key={slotId}
                            type="button"
                            onClick={() => place(slotId)}
                            onDragOver={(event) => event.preventDefault()}
                            onDrop={(event) => handleDrop(event, slotId)}
                            disabled={filled}
                            aria-label={
                              filled
                                ? `Placed piece, row ${Math.floor(slotId / size) + 1}, column ${(slotId % size) + 1}`
                                : isTarget
                                  ? `Empty space, row ${Math.floor(slotId / size) + 1}, column ${(slotId % size) + 1}. Place the chosen piece here.`
                                  : `Empty space, row ${Math.floor(slotId / size) + 1}, column ${(slotId % size) + 1}`
                            }
                            className={`relative aspect-square cursor-pointer overflow-hidden text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/70 disabled:cursor-default ${
                              wrong
                                ? "ring-2 ring-rose-500"
                                : highlighted
                                  ? "ring-2 ring-rose-400"
                                  : ""
                            }`}
                          >
                            {filled ? (
                              <motion.span
                                initial={
                                  prefersReduced
                                    ? false
                                    : { opacity: 0.72, scale: 0.88 }
                                }
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ type: "spring", stiffness: 320, damping: 22 }}
                                className="absolute inset-0 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.35)]"
                                style={{
                                  backgroundImage: `url(${content.photoSrc})`,
                                  backgroundSize: bgSize,
                                  backgroundPosition: slotBackgroundPosition(slotId, size),
                                  backgroundRepeat: "no-repeat",
                                }}
                              />
                            ) : (
                              <span
                                className={`absolute inset-0 transition-colors ${
                                  highlighted
                                    ? "bg-rose-100/60"
                                    : "bg-white/30"
                                }`}
                              />
                            )}
                          </button>
                        );
                      })}

                      {completed ? (
                        <motion.img
                          src={content.photoSrc}
                          alt=""
                          aria-hidden="true"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: prefersReduced ? 0.18 : 0.65, ease }}
                          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                        />
                      ) : null}

                      {completed && !prefersReduced ? (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 overflow-visible"
                        >
                          {Array.from({ length: 8 }).map((_, index) => (
                            <span
                              key={`heart-${runId}-${index}`}
                              className="heart-rise absolute bottom-3"
                              style={{
                                left: `${10 + ((index * 19) % 80)}%`,
                                width: 10 + (index % 3) * 3,
                                height: 10 + (index % 3) * 3,
                                ["--heart-duration" as string]: `${3.2 + (index % 3) * 0.5}s`,
                                ["--heart-delay" as string]: `${(index % 4) * 0.28}s`,
                                ["--heart-drift" as string]: `${(index % 2 === 0 ? 1 : -1) * 14}px`,
                                ["--heart-rise" as string]: "-120px",
                                ["--heart-rot" as string]: `${(index % 2 === 0 ? 1 : -1) * 14}deg`,
                                ["--heart-peak" as string]: 0.65,
                              }}
                            >
                              <svg
                                viewBox="0 0 24 24"
                                className="h-full w-full"
                                fill={index % 2 === 0 ? "#e07a9a" : "#e8b48d"}
                              >
                                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                              </svg>
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="mt-3 min-h-[40px] text-center">
                    <p
                      role="status"
                      aria-live="polite"
                      className={`text-xs leading-relaxed transition-colors ${
                        wrongSlot !== null
                          ? "font-medium text-rose-600"
                          : "text-ink-500"
                      }`}
                    >
                      {content.hintLabel && wrongSlot !== null
                        ? content.hintLabel
                        : content.instruction}
                    </p>
                  </div>
                </div>

                <div className="w-full">
                  <div className="editorial-frame rounded-[1.75rem] p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2 border-b border-rose-400/15 pb-2.5">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-rose-500">
                        Atelier Tray · {content.trayLabel}
                      </p>
                      <span className="rounded-full border border-rose-400/20 bg-cream-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-600">
                        {remaining.length} left
                      </span>
                    </div>

                    <div
                      className={`mt-3 grid gap-2 ${
                        size === 4 ? "grid-cols-4" : "grid-cols-3"
                      }`}
                    >
                      {trayOrder.map((pieceId) => {
                        const isPlaced = placed[pieceId];
                        const isSelected = selected === pieceId;
                        const highlighted = hintSlot === pieceId;

                        if (isPlaced) {
                          return (
                            <div
                              key={pieceId}
                              aria-hidden="true"
                              className="aspect-square rounded-xl border border-dashed border-rose-400/25 bg-white/35"
                            />
                          );
                        }

                        return (
                          <button
                            key={pieceId}
                            type="button"
                            draggable
                            onDragStart={(event) => {
                              event.dataTransfer.setData(
                                "text/plain",
                                String(pieceId),
                              );
                              event.dataTransfer.effectAllowed = "move";
                              setSelected(pieceId);
                            }}
                            onClick={() =>
                              setSelected((prev) =>
                                prev === pieceId ? null : pieceId,
                              )
                            }
                            aria-pressed={isSelected}
                            aria-label={`Puzzle piece, row ${Math.floor(pieceId / size) + 1}, column ${(pieceId % size) + 1}. ${isSelected ? "Selected." : "Select it, then choose a space."}`}
                            className={`relative aspect-square cursor-grab overflow-hidden rounded-xl transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/70 ${
                              isSelected
                                ? "-translate-y-1 scale-[1.06] shadow-[0_18px_32px_-12px_rgba(159,59,92,0.72)] ring-2 ring-rose-500"
                                : highlighted
                                  ? "ring-2 ring-rose-400"
                                  : "shadow-[0_8px_18px_-12px_rgba(159,59,92,0.48),inset_0_1px_0_rgba(255,255,255,0.75)] ring-1 ring-white hover:-translate-y-0.5 hover:shadow-[0_14px_24px_-12px_rgba(159,59,92,0.58)]"
                            }`}
                          >
                            <span
                              className="absolute inset-0"
                              style={{
                                backgroundImage: `url(${content.photoSrc})`,
                                backgroundSize: bgSize,
                                backgroundPosition: slotBackgroundPosition(pieceId, size),
                                backgroundRepeat: "no-repeat",
                              }}
                            />
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 rounded-xl shadow-[inset_0_1px_2px_rgba(255,255,255,0.65),inset_0_-2px_4px_rgba(120,45,70,0.18)]"
                            />
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={showHint}
                        className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/25 bg-white/85 px-4 py-2 text-xs font-medium text-rose-600 transition hover:border-rose-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
                      >
                        <Sparkles className="h-3 w-3 text-warm-300" />
                        Hint
                      </button>
                    </div>

                    <p className="mt-4 text-[11px] leading-relaxed text-ink-500">
                      {prefersReduced
                        ? "Select a piece, then choose its space."
                        : "Drag a piece, or select it first and then tap its space."}
                    </p>
                  </div>

                  <AnimatePresence initial={false}>
                    {completed ? (
                      <motion.div
                        key={`photo-puzzle-complete-${runId}`}
                        initial={{ opacity: 0, y: prefersReduced ? 0 : 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: prefersReduced ? 0.2 : 0.5, ease }}
                        className="editorial-frame mt-4 rounded-[1.75rem] p-5 text-center"
                      >
                        <div className="mx-auto h-24 w-24 overflow-hidden rounded-2xl border border-rose-400/20 shadow-sm sm:h-28 sm:w-28">
                          <img
                            src={content.photoSrc}
                            alt={content.photoAlt}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        {content.photoCaption ? (
                          <p className="mt-2 font-display text-xs italic text-ink-600">
                            {content.photoCaption}
                          </p>
                        ) : null}
                        <p className="mt-3 font-sans text-[11px] font-semibold uppercase tracking-[0.24em] text-rose-500 sm:text-xs">
                          {content.completedEyebrow}
                        </p>
                        <h3 className="font-display text-xl font-medium leading-snug text-ink-900">
                          {content.completedTitle}
                        </h3>
                        <p className="mx-auto mt-1.5 max-w-xs text-xs leading-relaxed text-ink-700">
                          {content.completedLine}
                        </p>
                        {content.isSampleContent ? (
                          <p className="mt-2 text-[10px] uppercase tracking-[0.16em] text-rose-500/70">
                            Temporary placeholder photo
                          </p>
                        ) : null}
                        <button
                          type="button"
                          onClick={replay}
                          className="mt-4 inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-6 py-3 text-sm font-semibold text-cream-50 shadow-[0_14px_32px_-12px_rgba(196,84,120,0.5)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
                        >
                          <RotateCcw className="h-4 w-4" />
                          {content.replayLabel}
                        </button>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </div>
  );
}
