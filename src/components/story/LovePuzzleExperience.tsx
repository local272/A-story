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
import { Heart, Maximize2, Minimize2, RotateCcw, Sparkles } from "lucide-react";
import type { LovePuzzleContent } from "@/lib/adventures/types";
import { LyricHeartCanvas } from "@/components/story/LyricHeartCanvas";

interface LovePuzzleExperienceProps {
  content: LovePuzzleContent;
  onCompleted?: (chapterSlug: string) => void;
}

const CHAPTER_SLUG = "personal-letter";
const SIZE = 3;
const TILE = 100;
const ART_SIZE = SIZE * TILE;
const TOTAL = SIZE * SIZE;
const KNOB_RADIUS = 12;
/**
 * Knobs stick out past the tile, so every piece is drawn with this much
 * spare room on each side. 14 units clears the 12-unit knob and its stroke.
 */
const PIECE_MARGIN = 14;
const PIECE_VIEW = TILE + PIECE_MARGIN * 2;
const COMPLETION_DELAY_MS = 620;
const HINT_VISIBLE_MS = 2600;

const HEART_PATH =
  "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z";

/** Fixed order keeps the tray the same on the server and in the browser. */
const PIECE_ORDER = [4, 1, 7, 0, 5, 2, 8, 3, 6];

/**
 * Jigsaw cuts. A knob value of 1 pushes the curve outward from the tile and
 * -1 pushes it inward, so two neighbours always fit together exactly.
 */
function horizontalKnob(row: number, col: number): number {
  if (row <= 0 || row >= SIZE) return 0;
  return (row + col) % 2 === 0 ? 1 : -1;
}

function verticalKnob(row: number, col: number): number {
  if (col <= 0 || col >= SIZE) return 0;
  return (row + col) % 2 === 0 ? 1 : -1;
}

function knobEdge(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  sign: number,
): string {
  if (sign === 0) return `L ${x2} ${y2}`;

  const dx = x2 - x1;
  const dy = y2 - y1;
  const startX = x1 + dx * 0.38;
  const startY = y1 + dy * 0.38;
  const endX = x1 + dx * 0.62;
  const endY = y1 + dy * 0.62;
  const sweep = sign > 0 ? 1 : 0;

  return [
    `L ${startX.toFixed(2)} ${startY.toFixed(2)}`,
    `A ${KNOB_RADIUS} ${KNOB_RADIUS} 0 0 ${sweep} ${endX.toFixed(2)} ${endY.toFixed(2)}`,
    `L ${x2} ${y2}`,
  ].join(" ");
}

function piecePath(row: number, col: number): string {
  const top = row === 0 ? 0 : -horizontalKnob(row, col);
  const bottom = horizontalKnob(row + 1, col);
  const left = col === 0 ? 0 : -verticalKnob(row, col);
  const right = verticalKnob(row, col + 1);

  return [
    "M 0 0",
    knobEdge(0, 0, TILE, 0, top),
    knobEdge(TILE, 0, TILE, TILE, right),
    knobEdge(TILE, TILE, 0, TILE, bottom),
    knobEdge(0, TILE, 0, 0, left),
    "Z",
  ].join(" ");
}

const PIECE_PATHS: string[][] = Array.from({ length: SIZE }, (_, row) =>
  Array.from({ length: SIZE }, (_, col) => piecePath(row, col)),
);

interface Piece {
  id: string;
  row: number;
  col: number;
  number: number;
}

const PIECES: Piece[] = PIECE_ORDER.map((position, index) => {
  const row = Math.floor(position / SIZE);
  const col = position % SIZE;
  return { id: `${row}-${col}`, row, col, number: index + 1 };
});

/**
 * The board fills row by row. A piece drawn for row/col must sit in that
 * exact cell, or the artwork would not line up.
 */
const BOARD_PIECES: Piece[] = [...PIECES].sort(
  (a, b) => a.row - b.row || a.col - b.col,
);

/** Deterministic hearts, so the celebration is never different after a reload. */
function pseudoRandom(index: number, salt: number): number {
  const value = ((index + 1) * 9301 + salt * 49297) % 233280;
  return value / 233280;
}

const CELEBRATION_HEARTS = Array.from({ length: 18 }, (_, index) => ({
  id: index,
  x: 6 + pseudoRandom(index, 1) * 88,
  size: 9 + pseudoRandom(index, 2) * 11,
  delay: pseudoRandom(index, 3) * 1.8,
  duration: 3.2 + pseudoRandom(index, 4) * 2.2,
  drift: (pseudoRandom(index, 5) - 0.5) * 54,
  opacity: 0.45 + pseudoRandom(index, 6) * 0.45,
}));

/** The romantic illustration, drawn in the 3 x 3 artwork space (300 x 300). */
function PuzzleArtwork() {
  return (
    <g>
      <rect width={ART_SIZE} height={ART_SIZE} fill="#fce5ea" />
      <circle cx={ART_SIZE} cy={0} r={196} fill="#f8d0dc" />
      <circle cx={0} cy={ART_SIZE} r={164} fill="#fdf3f4" />
      <circle cx={150} cy={152} r={142} fill="#f8ccd9" />
      <circle cx={150} cy={152} r={130} fill="#fbdae3" />

      <ellipse cx={66} cy={112} rx={16} ry={9} fill="#f5b5c7" transform="rotate(-34 66 112)" />
      <ellipse cx={84} cy={64} rx={13} ry={7} fill="#f9c7d4" transform="rotate(22 84 64)" />
      <ellipse cx={238} cy={72} rx={15} ry={8} fill="#f4aec2" transform="rotate(28 238 72)" />
      <ellipse cx={252} cy={128} rx={12} ry={7} fill="#fbd0dc" transform="rotate(-18 252 128)" />
      <ellipse cx={230} cy={236} rx={17} ry={9} fill="#f6b9c9" transform="rotate(36 230 236)" />
      <ellipse cx={64} cy={232} rx={14} ry={8} fill="#f8c4d2" transform="rotate(-24 64 232)" />

      <g transform="translate(150 150) scale(8.6) translate(-12 -12)">
        <path d={HEART_PATH} fill="#dd6f93" />
        <path
          d={HEART_PATH}
          fill="#f2a7bb"
          transform="scale(0.8) translate(2.9 2.9)"
        />
        <path
          d={HEART_PATH}
          fill="#fbdae1"
          transform="scale(0.5) translate(11.6 11.6)"
        />
      </g>

      <ellipse
        cx={112}
        cy={116}
        rx={20}
        ry={10}
        fill="#ffffff"
        opacity={0.55}
        transform="rotate(-32 112 116)"
      />

      <circle
        cx={150}
        cy={152}
        r={142}
        fill="none"
        stroke="#e7c7a4"
        strokeWidth={2.4}
        strokeDasharray="1 10"
        strokeLinecap="round"
      />
      <circle
        cx={150}
        cy={152}
        r={118}
        fill="none"
        stroke="#d98ea6"
        strokeWidth={1}
        strokeDasharray="16 12"
        opacity={0.55}
      />

      <path d={HEART_PATH} fill="#e991a9" transform="translate(46 40) scale(1.7)" />
      <path d={HEART_PATH} fill="#f4bccb" transform="translate(222 34) scale(1.2)" />
      <path d={HEART_PATH} fill="#e9a0b4" transform="translate(236 244) scale(2.1)" />
      <path d={HEART_PATH} fill="#f7c8d5" transform="translate(38 248) scale(1.4)" />

      <circle cx={150} cy={14} r={4} fill="#e7c7a4" />
      <circle cx={286} cy={176} r={3.4} fill="#e7c7a4" />
      <circle cx={20} cy={192} r={3.4} fill="#e7c7a4" />
      <circle cx={236} cy={300} r={2.6} fill="#e7c7a4" />
      <circle cx={64} cy={6} r={2.6} fill="#e7c7a4" />
    </g>
  );
}

function PieceFace({ row, col }: { row: number; col: number }) {
  const clipId = `love-puzzle-clip-${row}-${col}`;
  const path = PIECE_PATHS[row]?.[col] ?? "";

  return (
    <svg
      viewBox={`${-PIECE_MARGIN} ${-PIECE_MARGIN} ${PIECE_VIEW} ${PIECE_VIEW}`}
      className="h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <path d={path} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <g transform={`translate(${-col * TILE} ${-row * TILE})`}>
          <PuzzleArtwork />
        </g>
      </g>
      <path d={path} fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth={1.4} />
      <path d={path} fill="none" stroke="rgba(159,59,92,0.32)" strokeWidth={0.5} />
    </svg>
  );
}

function SealedHeart({ reduced }: { reduced: boolean }) {
  return (
    <motion.div
      aria-hidden="true"
      className="relative mx-auto h-36 w-36 sm:h-40 sm:w-40"
      animate={reduced ? undefined : { y: [0, -7, 0] }}
      transition={
        reduced
          ? undefined
          : { duration: 5.2, repeat: Infinity, ease: "easeInOut" }
      }
    >
      <span className="absolute inset-[-16%] rounded-full bg-white/60 blur-2xl" />
      <svg viewBox="0 0 200 200" className="relative h-full w-full">
        <g transform="translate(100 102) scale(6.4) translate(-12 -12)">
          <path d={HEART_PATH} fill="#dd6f93" />
          <path
            d={HEART_PATH}
            fill="#f4aabf"
            transform="scale(0.82) translate(2.6 2.6)"
          />
        </g>
        <path
          d="M 60 104 H 140"
          stroke="#e8c9a0"
          strokeWidth={7}
          strokeLinecap="round"
        />
        <path
          d="M 60 104 l -14 -9 M 60 104 l -13 10"
          stroke="#e8c9a0"
          strokeWidth={5}
          strokeLinecap="round"
        />
        <path
          d="M 140 104 l 14 -9 M 140 104 l 13 10"
          stroke="#e8c9a0"
          strokeWidth={5}
          strokeLinecap="round"
        />
        <circle
          cx={100}
          cy={104}
          r={14}
          fill="#fdf2f4"
          stroke="#e8c9a0"
          strokeWidth={3}
        />
        <path
          d={HEART_PATH}
          fill="#c45478"
          transform="translate(93.4 97.4) scale(0.55)"
        />
      </svg>
    </motion.div>
  );
}

export function LovePuzzleExperience({
  content,
  onCompleted,
}: LovePuzzleExperienceProps) {
  const prefersReduced = useReducedMotion() ?? false;

  const [stage, setStage] = useState<"intro" | "puzzle">("intro");
  const [selected, setSelected] = useState<string | null>(null);
  const [placed, setPlaced] = useState<Record<string, boolean>>({});
  const [placedCount, setPlacedCount] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [wrongSlot, setWrongSlot] = useState<string | null>(null);
  const [runId, setRunId] = useState(0);

  const placedRef = useRef<Set<string>>(new Set());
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

  useEffect(() => clearTimers, [clearTimers]);

  const [lyricFullscreen, setLyricFullscreen] = useState(false);
  const [showLyricPopup, setShowLyricPopup] = useState(false);

  const resetPuzzle = useCallback(() => {
    clearTimers();
    setLyricFullscreen(false);
    setShowLyricPopup(false);
    placedRef.current = new Set();
    setSelected(null);
    setPlaced({});
    setPlacedCount(0);
    setCompleted(false);
    setHint(null);
    setWrongSlot(null);
  }, [clearTimers]);

  useEffect(() => {
    if (!completed) return;
    const openT = window.setTimeout(
      () => setLyricFullscreen(true),
      prefersReduced ? 150 : 450,
    );
    const popT = window.setTimeout(
      () => setShowLyricPopup(true),
      prefersReduced ? 250 : 4800,
    );
    return () => {
      window.clearTimeout(openT);
      window.clearTimeout(popT);
    };
  }, [completed, prefersReduced]);

  useEffect(() => {
    if (!lyricFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLyricFullscreen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [lyricFullscreen]);

  const start = useCallback(() => {
    resetPuzzle();
    setStage("puzzle");
  }, [resetPuzzle]);

  const replay = useCallback(() => {
    resetPuzzle();
    setRunId((prev) => prev + 1);
    setStage("puzzle");
  }, [resetPuzzle]);

  const showWrong = useCallback((slotId: string) => {
    setHint(content.hintLabel);
    setWrongSlot(slotId);

    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
    }
    hintTimerRef.current = window.setTimeout(() => {
      setHint(null);
      hintTimerRef.current = null;
    }, HINT_VISIBLE_MS);

    if (wrongTimerRef.current !== null) {
      window.clearTimeout(wrongTimerRef.current);
    }
    wrongTimerRef.current = window.setTimeout(() => {
      setWrongSlot(null);
      wrongTimerRef.current = null;
    }, 520);
  }, [content.hintLabel]);

  const attemptPlace = useCallback(
    (slotId: string, pieceId: string | null) => {
      if (placedRef.current.has(slotId)) return;
      if (!pieceId) {
        setHint("Choose a piece from the tray first.");
        return;
      }
      if (pieceId !== slotId) {
        showWrong(slotId);
        return;
      }

      // The ref guard stops a fast double tap from placing one piece twice.
      placedRef.current.add(slotId);
      const nextCount = placedRef.current.size;

      setPlaced((prev) => ({ ...prev, [slotId]: true }));
      setPlacedCount(nextCount);
      setSelected(null);
      setHint(null);

      if (nextCount === TOTAL && !completionTimerRef.current) {
        completionTimerRef.current = window.setTimeout(
          () => {
            setCompleted(true);
            completionTimerRef.current = null;
            if (!completedRef.current && onCompleted) {
              completedRef.current = true;
              onCompleted(CHAPTER_SLUG);
            }
          },
          prefersReduced ? 120 : COMPLETION_DELAY_MS,
        );
      }
    },
    [onCompleted, prefersReduced, showWrong],
  );

  const place = useCallback(
    (slotId: string) => attemptPlace(slotId, selected),
    [attemptPlace, selected],
  );

  const handleDrop = useCallback(
    (event: DragEvent<HTMLButtonElement>, slotId: string) => {
      event.preventDefault();
      const pieceId = event.dataTransfer.getData("text/plain");
      if (!pieceId) return;
      attemptPlace(slotId, pieceId);
    },
    [attemptPlace],
  );

  const remaining = useMemo(
    () => PIECES.filter((piece) => !placed[piece.id]),
    [placed],
  );

  const progress = Math.round((placedCount / TOTAL) * 100);
  const ease = [0.22, 1, 0.36, 1] as const;
  const fadeDuration = prefersReduced ? 0.18 : 0.42;

  const announcement = completed
    ? `${content.completedTitle} ${content.completedLine}`
    : `${placedCount} of ${TOTAL} ${content.placedLabel}.`;

  return (
    <div className="relative w-full overflow-hidden">
      {/* Warm blush atmosphere (radial gradients for smooth mobile GPU) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{
          background:
            "radial-gradient(24rem 24rem at 12% 16%, rgba(255, 217, 228, 0.55), transparent 70%), " +
            "radial-gradient(26rem 26rem at 88% 42%, rgba(255, 201, 214, 0.48), transparent 70%), " +
            "radial-gradient(26rem 24rem at 45% 92%, rgba(255, 227, 213, 0.52), transparent 70%)",
        }}
      />

      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-col px-4 pb-8 pt-5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {content.isSampleContent ? (
            <p className="flex w-fit items-center gap-2 rounded-full border border-rose-400/25 bg-white/88 px-3.5 py-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-rose-600">
              <Sparkles className="h-3 w-3 text-rose-400" />
              Temporary sample puzzle
            </p>
          ) : (
            <span />
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/25 bg-white/88 px-3.5 py-1.5 text-[11px] font-medium text-rose-600">
            <Heart className="h-3 w-3 fill-rose-400 text-rose-400" />
            {placedCount} / {TOTAL} {content.placedLabel}
          </span>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {stage === "intro" ? (
            <motion.div
              key="love-puzzle-intro"
              initial={{ opacity: 0, y: prefersReduced ? 0 : 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: prefersReduced ? 0 : -10 }}
              transition={{ duration: fadeDuration, ease }}
              className="silk-panel mx-auto mt-6 w-full max-w-xl rounded-[2rem] px-5 py-8 text-center sm:px-9 sm:py-10"
            >
              <SealedHeart reduced={prefersReduced} />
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
                  9 pieces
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
              key="love-puzzle-board"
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
                {/* Board */}
                <div className="mx-auto w-full max-w-[420px]">
                  <div className="mb-2.5 flex items-center justify-between gap-3 px-1">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-rose-500">
                      {content.placedLabel}
                    </p>
                    <p className="text-[11px] font-semibold text-rose-600">
                      {placedCount}/{TOTAL}
                    </p>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={TOTAL}
                    aria-valuenow={placedCount}
                    aria-label={`${content.placedLabel}: ${placedCount} of ${TOTAL}`}
                    className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-white/70"
                  >
                    <motion.div
                      className="h-full rounded-full bg-gradient-to-r from-rose-400 to-warm-300"
                      initial={false}
                      animate={{ width: `${progress}%` }}
                      transition={{ duration: prefersReduced ? 0 : 0.45, ease }}
                    />
                  </div>

                  <div className="relative rounded-[26px] border border-white/80 bg-white/45 p-2 shadow-[0_24px_60px_-34px_rgba(159,59,92,0.5)] backdrop-blur-sm">
                    {completed ? (
                      <motion.span
                        aria-hidden="true"
                        initial={{ opacity: 0 }}
                        animate={
                          prefersReduced
                            ? { opacity: 0.55 }
                            : { opacity: [0.35, 0.7, 0.35] }
                        }
                        transition={
                          prefersReduced
                            ? { duration: 0.3 }
                            : { duration: 3.4, repeat: Infinity, ease: "easeInOut" }
                        }
                        className="pointer-events-none absolute inset-[-8%] rounded-[36px] bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.9),rgba(255,214,158,0.35)_58%,transparent_72%)]"
                      />
                    ) : null}

                    <div
                      key={`board-${runId}`}
                      className="relative grid aspect-square w-full grid-cols-3 grid-rows-3"
                    >
                      <svg
                        viewBox={`0 0 ${ART_SIZE} ${ART_SIZE}`}
                        aria-hidden="true"
                        className={`pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-500 ${
                          completed ? "opacity-0" : "opacity-[0.16]"
                        }`}
                      >
                        <PuzzleArtwork />
                      </svg>

                      {completed ? (
                        <svg
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 z-20 m-auto h-[62%] w-[62%] drop-shadow-[0_0_12px_rgba(240,185,150,0.85)]"
                        >
                          <motion.path
                            d={HEART_PATH}
                            fill="none"
                            stroke="#fff5ee"
                            strokeWidth="1.2"
                            strokeLinecap="round"
                            initial={{ pathLength: prefersReduced ? 1 : 0, opacity: 0 }}
                            animate={{ pathLength: 1, opacity: 0.92 }}
                            transition={{
                              duration: prefersReduced ? 0.2 : 1.05,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                          />
                        </svg>
                      ) : null}

                      {BOARD_PIECES.map((piece) => {
                        const filled = Boolean(placed[piece.id]);
                        const isTarget = selected !== null;
                        const wrong = wrongSlot === piece.id;

                        return (
                          <button
                            key={piece.id}
                            type="button"
                            onClick={() => place(piece.id)}
                            onDragOver={(event) => event.preventDefault()}
                            onDrop={(event) => handleDrop(event, piece.id)}
                            disabled={filled}
                            aria-label={
                              filled
                                ? `Placed piece, row ${piece.row + 1}, column ${piece.col + 1}`
                                : isTarget
                                  ? `Empty space, row ${piece.row + 1}, column ${piece.col + 1}. Place the chosen piece here.`
                                  : `Empty space, row ${piece.row + 1}, column ${piece.col + 1}`
                            }
                            className="relative aspect-square cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/70 disabled:cursor-default"
                          >
                            {filled ? null : (
                              <svg
                                viewBox={`${-PIECE_MARGIN} ${-PIECE_MARGIN} ${PIECE_VIEW} ${PIECE_VIEW}`}
                                aria-hidden="true"
                                className="pointer-events-none absolute"
                                style={{ inset: `-${PIECE_MARGIN}%` }}
                              >
                                <path
                                  d={PIECE_PATHS[piece.row]?.[piece.col] ?? ""}
                                  fill="none"
                                  stroke={
                                    wrong
                                      ? "rgba(159,59,92,0.9)"
                                      : isTarget
                                        ? "rgba(190,70,110,0.6)"
                                        : "rgba(190,70,110,0.26)"
                                  }
                                  strokeWidth={
                                    wrong ? 2.4 : isTarget ? 1.9 : 1.3
                                  }
                                  strokeLinejoin="round"
                                />
                              </svg>
                            )}
                            {filled ? (
                              <span
                                className="pointer-events-none absolute"
                                style={{ inset: `-${PIECE_MARGIN}%` }}
                              >
                                <motion.span
                                  className="block h-full w-full drop-shadow-[0_6px_12px_rgba(159,59,92,0.25)]"
                                  initial={
                                    prefersReduced
                                      ? false
                                      : { scale: 0.82, opacity: 0.4 }
                                  }
                                  animate={{ scale: 1, opacity: 1 }}
                                  transition={{
                                    type: "spring",
                                    stiffness: 320,
                                    damping: 22,
                                  }}
                                >
                                  <PieceFace row={piece.row} col={piece.col} />
                                </motion.span>
                              </span>
                            ) : null}
                          </button>
                        );
                      })}

                      {completed && !prefersReduced ? (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 overflow-visible"
                        >
                          {CELEBRATION_HEARTS.map((heart) => (
                            <motion.span
                              key={`heart-${runId}-${heart.id}`}
                              className="absolute bottom-2"
                              style={{
                                left: `${heart.x}%`,
                                width: heart.size,
                                height: heart.size,
                              }}
                              initial={{ opacity: 0, y: 12, x: 0 }}
                              animate={{
                                opacity: [0, heart.opacity, 0],
                                y: -170,
                                x: heart.drift,
                              }}
                              transition={{
                                duration: heart.duration,
                                delay: heart.delay,
                                repeat: Infinity,
                                repeatDelay: 0.4,
                                ease: "easeOut",
                              }}
                            >
                              <svg
                                viewBox="0 0 24 24"
                                className="h-full w-full"
                                fill={heart.id % 2 === 0 ? "#e07a9a" : "#e8b48d"}
                              >
                                <path d={HEART_PATH} />
                              </svg>
                            </motion.span>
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
                        hint ? "font-medium text-rose-600" : "text-ink-500"
                      }`}
                    >
                      {hint ?? content.instruction}
                    </p>
                  </div>
                </div>

                {/* Tray and completion */}
                <div className="w-full">
                  <div className="silk-panel rounded-[1.75rem] p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-rose-500">
                        {content.trayLabel}
                      </p>
                      <span className="text-[11px] font-medium text-ink-500">
                        {remaining.length}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2">
                      {PIECES.map((piece) => {
                        const isPlaced = Boolean(placed[piece.id]);
                        const isSelected = selected === piece.id;

                        if (isPlaced) {
                          return (
                            <div
                              key={piece.id}
                              aria-hidden="true"
                              className="aspect-square rounded-xl border border-dashed border-rose-400/25 bg-white/35"
                            />
                          );
                        }

                        return (
                          <button
                            key={piece.id}
                            type="button"
                            draggable
                            onDragStart={(event) => {
                              event.dataTransfer.setData("text/plain", piece.id);
                              event.dataTransfer.effectAllowed = "move";
                              setSelected(piece.id);
                            }}
                            onClick={() => setSelected(piece.id)}
                            aria-pressed={isSelected}
                            aria-label={`Puzzle piece ${piece.number}, not placed. Select it, then choose a space.`}
                            className={`relative aspect-square cursor-grab rounded-xl transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/70 ${
                              isSelected
                                ? "-translate-y-1 scale-[1.06] bg-white shadow-[0_18px_32px_-12px_rgba(159,59,92,0.7)] ring-2 ring-rose-500"
                                : "bg-white/85 shadow-[0_8px_18px_-12px_rgba(159,59,92,0.48),inset_0_1px_0_rgba(255,255,255,0.75)] ring-1 ring-white hover:-translate-y-0.5 hover:shadow-[0_14px_24px_-12px_rgba(159,59,92,0.58)]"
                            }`}
                          >
                            <span className="pointer-events-none absolute inset-0">
                              <PieceFace row={piece.row} col={piece.col} />
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {remaining.length === 0 ? (
                      <p className="mt-4 rounded-2xl border border-rose-400/25 bg-white/70 px-3 py-4 text-center text-xs leading-relaxed text-rose-600">
                        Every piece is in its place.
                      </p>
                    ) : null}

                    <p className="mt-4 text-[11px] leading-relaxed text-ink-500">
                      {prefersReduced
                        ? "Select a piece, then choose its space."
                        : "Drag a piece, or select it first and then tap its space. Keyboard: choose a piece with Enter, then choose a space."}
                    </p>
                  </div>

                  <AnimatePresence initial={false}>
                    {completed ? (
                      <motion.div
                        key={`love-puzzle-complete-${runId}`}
                        initial={{ opacity: 0, y: prefersReduced ? 0 : 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: prefersReduced ? 0.2 : 0.5, ease }}
                        className="mt-4 rounded-[26px] border border-rose-400/25 bg-white/80 p-5 text-center shadow-[0_20px_50px_-30px_rgba(159,59,92,0.5)] backdrop-blur-md"
                      >
                        <div className="mx-auto grid h-11 w-11 place-items-center rounded-full border border-rose-400/35 bg-rose-50">
                          <Heart className="h-5 w-5 fill-rose-400 text-rose-400" />
                        </div>
                        <p className="mt-2 font-sans text-[11px] font-semibold uppercase tracking-[0.24em] text-rose-500 sm:text-xs">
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
                            Temporary sample message
                          </p>
                        ) : null}
                        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              setLyricFullscreen(true);
                              setShowLyricPopup(true);
                            }}
                            className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-5 py-3 text-sm font-semibold text-cream-50 shadow-[0_14px_32px_-12px_rgba(196,84,120,0.5)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
                          >
                            <Maximize2 className="h-4 w-4" />
                            View Lyric Heart
                          </button>
                          <button
                            type="button"
                            onClick={replay}
                            className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full border border-rose-400/30 bg-white px-5 py-3 text-sm font-semibold text-rose-600 transition hover:border-rose-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
                          >
                            <RotateCcw className="h-4 w-4" />
                            {content.replayLabel}
                          </button>
                        </div>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {lyricFullscreen ? (
          <motion.div
            key="lyric-heart-fullscreen"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="nocturne-rose-panel fixed inset-0 z-30 flex min-h-dvh w-screen flex-col items-center justify-end overflow-hidden p-5 pb-7 text-center text-cream-50 sm:p-8"
          >
            <LyricHeartCanvas
              prefersReduced={Boolean(prefersReduced)}
              phrase={content.completedTitle}
            />
            <div className="absolute inset-x-4 top-4 z-10 flex items-center justify-between sm:inset-x-6">
              <span className="rounded-full border border-blush-200/20 bg-black/45 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-blush-100">
                Lyric Heart
              </span>
              <button
                type="button"
                onClick={() => setLyricFullscreen(false)}
                className="inline-flex items-center gap-1.5 rounded-full border border-blush-200/30 bg-black/45 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-cream-50 transition hover:bg-black/65"
              >
                <Minimize2 className="h-3 w-3" />
                Exit Full Screen
              </button>
            </div>

            <AnimatePresence>
              {showLyricPopup ? (
                <motion.div
                  key="lyric-heart-bottom-popup"
                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
                  transition={{ duration: prefersReduced ? 0.2 : 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="relative z-10 w-full max-w-lg rounded-3xl border border-blush-200/25 bg-black/65 px-6 py-5 text-center shadow-2xl backdrop-blur-md"
                >
                  <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-blush-200">
                    {content.completedEyebrow}
                  </p>
                  <h3 className="mt-1.5 font-display text-2xl font-medium text-cream-50 sm:text-3xl">
                    {content.completedTitle}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-blush-100/90">
                    {content.completedLine}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={replay}
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-blush-200/35 bg-white/15 px-4 py-1.5 text-xs font-medium text-cream-50 transition hover:bg-white/25"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {content.replayLabel}
                    </button>
                    <button
                      type="button"
                      onClick={() => setLyricFullscreen(false)}
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-blush-200/25 bg-black/40 px-4 py-1.5 text-xs font-medium text-blush-100 transition hover:bg-black/60"
                    >
                      <Minimize2 className="h-3.5 w-3.5" />
                      Back to Puzzle
                    </button>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </div>
  );
}
