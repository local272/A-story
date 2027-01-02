"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useAnimationControls,
  useReducedMotion,
  type Variants,
} from "framer-motion";
import { ArrowRight, Heart, RotateCcw, Sparkles } from "lucide-react";
import { GoldDivider } from "@/components/design-system/GoldDivider";
import type { SurpriseWheelContent } from "@/lib/adventures/types";

type WheelStage = "idle" | "spinning" | "revealed" | "complete";

const CHAPTER_SLUG = "wheel-of-wishes";
const VIEW_SIZE = 400;
const CENTER = VIEW_SIZE / 2;
const WHEEL_RADIUS = 186;
const LABEL_RADIUS = 120;
const HEART_RADIUS = 158;
const SPIN_DURATION_MS = 5100;
const REDUCED_REVEAL_MS = 260;
const WIND_UP_DEG = 9;
const SEGMENT_FILLS = ["#fdf1f4", "#f8dde5", "#fbe9ef", "#f2cbd8"];
const SPIN_EASE = [0.16, 1, 0.3, 1] as const;
const SPIN_SEGMENT_EASE = [0.14, 0.62, 0.18, 1] as const;
const HEART_PATH =
  "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z";

const CELEBRATION_COLORS = [
  "#e07a9a",
  "#f0b996",
  "#f4c7d6",
  "#c45478",
  "#f3d7b4",
  "#f8e4ea",
];

const CELEBRATION_PIECES = Array.from({ length: 18 }, (_, index) => {
  const kind =
    index % 3 === 0 ? "heart" : index % 3 === 1 ? "petal" : "dot";
  return {
    id: index,
    kind,
    left: 8 + ((index * 47 + 13) % 84),
    top: 6 + ((index * 29 + 7) % 22),
    delay: ((index * 17) % 17) / 100,
    duration: 1.05 + ((index * 23) % 55) / 100,
    fall: 78 + ((index * 37) % 84),
    drift: (index % 2 === 0 ? 1 : -1) * (6 + ((index * 19) % 22)),
    spin: (index % 2 === 0 ? 1 : -1) * (90 + ((index * 41) % 160)),
    size: 7 + ((index * 11) % 7),
    color: CELEBRATION_COLORS[index % CELEBRATION_COLORS.length],
  };
}) as ReadonlyArray<{
  id: number;
  kind: "heart" | "petal" | "dot";
  left: number;
  top: number;
  delay: number;
  duration: number;
  fall: number;
  drift: number;
  spin: number;
  size: number;
  color: string;
}>;

function polarPoint(angleDeg: number, radius: number) {
  const radians = (angleDeg * Math.PI) / 180;
  return {
    x: CENTER + radius * Math.sin(radians),
    y: CENTER - radius * Math.cos(radians),
  };
}

function segmentPath(startAngle: number, endAngle: number) {
  const start = polarPoint(startAngle, WHEEL_RADIUS);
  const end = polarPoint(endAngle, WHEEL_RADIUS);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;

  return [
    `M ${CENTER} ${CENTER}`,
    `L ${start.x.toFixed(2)} ${start.y.toFixed(2)}`,
    `A ${WHEEL_RADIUS} ${WHEEL_RADIUS} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

/**
 * The wheel turns clockwise and the pointer sits at the top (0°).
 * A segment that started at angle A now sits at A + rotation.
 */
function segmentIndexAtRotation(rotation: number, count: number) {
  if (count <= 0) return 0;
  const step = 360 / count;
  const pointerAngle = (((360 - (rotation % 360)) % 360) + 360) % 360;
  return Math.min(count - 1, Math.floor(pointerAngle / step));
}

/** Rotation that puts the centre of segment `index` under the top pointer. */
function targetRotationFor(
  from: number,
  index: number,
  count: number,
  turns: number,
) {
  if (count <= 0) return from;
  const step = 360 / count;
  const base = from - (((from % 360) + 360) % 360);
  const segmentCenter = index * step + step / 2;
  const delta =
    (((360 - ((segmentCenter + base) % 360)) % 360) + 360) % 360;
  return base + turns * 360 + delta;
}

function WheelCelebration() {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      data-wheel-celebration
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
    >
      {CELEBRATION_PIECES.map((piece) => {
        const sharedStyle = {
          left: `${piece.left}%`,
          top: `${piece.top}%`,
          width: piece.size,
          height: piece.size,
          color: piece.color,
        };

        return (
          <motion.span
            key={piece.id}
            className="absolute block will-change-transform"
            style={sharedStyle}
            initial={{ opacity: 0, x: 0, y: 0, rotate: 0, scale: 0.45 }}
            animate={{
              opacity: [0, 1, 0.9, 0],
              x: [0, piece.drift * 0.5, piece.drift * 0.85, piece.drift],
              y: [0, -7, piece.fall * 0.55, piece.fall],
              rotate: [
                0,
                piece.spin * 0.35,
                piece.spin * 0.8,
                piece.spin,
              ],
              scale: [0.45, 1, 0.95, 0.75],
            }}
            transition={{
              duration: piece.duration,
              delay: piece.delay,
              times: [0, 0.16, 0.64, 1],
              ease: "easeOut",
            }}
          >
            {piece.kind === "heart" ? (
              <svg
                viewBox="0 0 24 24"
                className="h-full w-full"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d={HEART_PATH} />
              </svg>
            ) : (
              <span
                className="block h-full w-full"
                style={{
                  backgroundColor: "currentColor",
                  borderRadius:
                    piece.kind === "petal"
                      ? "70% 30% 65% 35%"
                      : "9999px",
                }}
              />
            )}
          </motion.span>
        );
      })}
    </div>
  );
}

export function SurpriseWheelExperience({
  content,
  onCompleted,
  isChapterCompleted = false,
}: {
  content: SurpriseWheelContent;
  onCompleted?: (chapterSlug: string) => void;
  isChapterCompleted?: boolean;
}) {
  const prefersReduced = useReducedMotion();
  const count = content.segments.length;
  const step = count > 0 ? 360 / count : 360;
  const wheelControls = useAnimationControls();

  const [stage, setStage] = useState<WheelStage>("idle");
  const [revealedIndex, setRevealedIndex] = useState<number | null>(null);

  const spinLockRef = useRef(false);
  const lastIndexRef = useRef<number | null>(null);
  const spinTimerRef = useRef<number | null>(null);
  const rotationRef = useRef(0);
  const completionSignalledRef = useRef(false);

  useEffect(() => {
    const spinTimer = spinTimerRef;
    return () => {
      if (spinTimer.current !== null) {
        window.clearTimeout(spinTimer.current);
      }
    };
  }, []);

  const completeSpin = useCallback(
    (finalRotation: number) => {
      if (!spinLockRef.current) return;
      spinLockRef.current = false;

      // Read the prize from the real wheel angle, so the pointer and the
      // revealed surprise can never disagree.
      wheelControls.set({ rotate: finalRotation });
      const index = segmentIndexAtRotation(finalRotation, count);
      lastIndexRef.current = index;
      setRevealedIndex(index);
      setStage("revealed");
    },
    [count, wheelControls],
  );

  const spin = useCallback(() => {
    if (spinLockRef.current || count === 0) return;

    let index = Math.floor(Math.random() * count);
    if (count > 1 && index === lastIndexRef.current) {
      index = (index + 1 + Math.floor(Math.random() * (count - 1))) % count;
    }

    const turns = 4 + Math.floor(Math.random() * 2);
    const from = rotationRef.current;
    const target = targetRotationFor(from, index, count, turns);
    rotationRef.current = target;

    spinLockRef.current = true;
    setRevealedIndex(null);
    setStage("spinning");

    if (prefersReduced) {
      wheelControls.set({ rotate: target });
    } else {
      void wheelControls.start({
        rotate: [from, from - WIND_UP_DEG, target],
        transition: {
          duration: SPIN_DURATION_MS / 1000,
          times: [0, 0.09, 1],
          ease: ["easeInOut", SPIN_SEGMENT_EASE],
        },
      });
    }

    if (spinTimerRef.current !== null) {
      window.clearTimeout(spinTimerRef.current);
    }
    spinTimerRef.current = window.setTimeout(
      () => completeSpin(target),
      prefersReduced ? REDUCED_REVEAL_MS : SPIN_DURATION_MS + 120,
    );
  }, [completeSpin, count, prefersReduced, wheelControls]);

  const handleKeep = useCallback(() => {
    const hasResult =
      revealedIndex !== null &&
      revealedIndex >= 0 &&
      revealedIndex < content.segments.length;
    if (!hasResult) return;

    setStage("complete");

    // Keep is the only completion event for Chapter 8. The ref stops a rapid
    // double press, and isChapterCompleted stops repeats after re-entry.
    if (isChapterCompleted || completionSignalledRef.current) return;
    completionSignalledRef.current = true;
    onCompleted?.(CHAPTER_SLUG);
  }, [content.segments.length, isChapterCompleted, onCompleted, revealedIndex]);

  const result =
    revealedIndex !== null ? content.segments[revealedIndex] ?? null : null;
  const isSpinning = stage === "spinning";
  const ease = SPIN_EASE;
  const fadeDuration = prefersReduced ? 0.18 : 0.4;

  const revealContainer: Variants = {
    hidden: {
      opacity: 0,
      scale: prefersReduced ? 1 : 0.95,
      y: prefersReduced ? 0 : 16,
    },
    show: {
      opacity: 1,
      scale: 1,
      y: 0,
      transition: prefersReduced
        ? { duration: 0.2, ease }
        : {
            duration: 0.5,
            ease,
            staggerChildren: 0.075,
            delayChildren: 0.08,
          },
    },
    exit: {
      opacity: 0,
      y: prefersReduced ? 0 : -8,
      transition: { duration: prefersReduced ? 0.15 : 0.26, ease },
    },
  };

  const revealItem: Variants = {
    hidden: {
      opacity: 0,
      y: prefersReduced ? 0 : 10,
      scale: prefersReduced ? 1 : 0.98,
    },
    show: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        duration: prefersReduced ? 0.16 : 0.44,
        ease,
      },
    },
  };

  const announcement = isSpinning
    ? content.spinningLabel
    : result
      ? `The wheel chose: ${result.title}.`
      : "";

  return (
    <div className="mx-auto w-full max-w-4xl">
      {content.isSampleContent ? (
        <p className="mx-auto mb-5 flex w-fit items-center gap-2 rounded-full border border-warm-300/45 bg-warm-200/45 px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-rose-600">
          <Sparkles className="h-3 w-3 text-warm-300" />
          Temporary sample surprises
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center lg:gap-8">
        {/* Wheel */}
        <div className="relative mx-auto w-full max-w-[330px] sm:max-w-[370px]">
          <AnimatePresence initial={false}>
            {stage === "revealed" && !prefersReduced ? (
              <>
                <motion.span
                  key="wheel-landing-glow"
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-4 rounded-full bg-[radial-gradient(circle,rgba(250,208,223,0.78)_0%,rgba(251,224,204,0.42)_48%,transparent_72%)]"
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: [0.72, 1, 0.82], scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 1.4, ease }}
                />
                <motion.span
                  key="wheel-landing-ring"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[1%] rounded-full border border-rose-300/50"
                  initial={{ opacity: 0.65, scale: 0.94 }}
                  animate={{ opacity: 0, scale: 1.12 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 1.05, ease: "easeOut" }}
                />
              </>
            ) : null}
          </AnimatePresence>

          <div className="pointer-events-none absolute left-1/2 top-[-13px] z-30 -translate-x-1/2">
            <motion.div
              className="origin-top"
              animate={
                prefersReduced
                  ? { y: 0, rotate: 0, scale: 1 }
                  : isSpinning
                    ? {
                        rotate: [0, -4, 4, 0],
                        y: [0, -1.5, 0, -1.5, 0],
                      }
                    : stage === "revealed"
                      ? { y: [0, -4, 0], scale: [1, 1.08, 1] }
                      : { y: 0, rotate: 0, scale: 1 }
              }
              transition={
                isSpinning && !prefersReduced
                  ? { duration: 0.52, repeat: Infinity, ease: "easeInOut" }
                  : { duration: 0.55, ease }
              }
            >
              <svg
                width="30"
                height="34"
                viewBox="0 0 30 34"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient
                    id="surprise-wheel-pointer"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0" stopColor="#e8a3b8" />
                    <stop offset="1" stopColor="#b8466d" />
                  </linearGradient>
                </defs>
                <polygon
                  points="15,34 1,2 29,2"
                  fill="url(#surprise-wheel-pointer)"
                  stroke="#fdf1f4"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              </svg>
            </motion.div>
          </div>

          <div className="relative aspect-square w-full">
            <motion.span
              aria-hidden="true"
              className="pointer-events-none absolute inset-[-7%] rounded-full bg-blush-200/50 blur-2xl"
              animate={
                prefersReduced
                  ? { opacity: 1, scale: 1 }
                  : isSpinning
                    ? {
                        opacity: [0.45, 0.82, 0.45],
                        scale: [0.98, 1.03, 0.98],
                      }
                    : stage === "revealed"
                      ? { opacity: [0.62, 0.96, 0.72], scale: [0.98, 1.06, 1] }
                      : { opacity: 1, scale: 1 }
              }
              transition={
                isSpinning && !prefersReduced
                  ? { duration: 1.15, repeat: Infinity, ease: "easeInOut" }
                  : { duration: 0.85, ease }
              }
            />

            <div
              role="img"
              aria-label={`${content.title}: a wheel with ${count} surprises. The pointer at the top marks the prize.`}
              className="relative h-full w-full"
            >
              <motion.div
                className={`absolute inset-0 will-change-transform transition-[filter] duration-300 ${
                  isSpinning && !prefersReduced ? "blur-[0.7px]" : ""
                }`}
                initial={{ rotate: 0 }}
                animate={wheelControls}
              >
                <svg
                  viewBox={`0 0 ${VIEW_SIZE} ${VIEW_SIZE}`}
                  className="h-full w-full"
                  aria-hidden="true"
                >
                  <defs>
                    <radialGradient
                      id="surprise-wheel-sheen"
                      cx="50%"
                      cy="38%"
                      r="68%"
                    >
                      <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
                      <stop offset="0.55" stopColor="#ffffff" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  <circle
                    cx={CENTER}
                    cy={CENTER}
                    r={WHEEL_RADIUS}
                    fill="#fbe9ef"
                    stroke="#e5b3c4"
                    strokeWidth="6"
                  />
                  {Array.from({ length: 12 }).map((_, pegIdx) => {
                    const pegPt = polarPoint(pegIdx * 30, WHEEL_RADIUS - 7);
                    return (
                      <circle
                        key={`peg-${pegIdx}`}
                        cx={pegPt.x}
                        cy={pegPt.y}
                        r="3.2"
                        fill="#fff7f9"
                        stroke="#c45478"
                        strokeWidth="1.2"
                      />
                    );
                  })}
                  {content.segments.map((segment, index) => {
                    const startAngle = index * step;
                    const endAngle = startAngle + step;
                    const midAngle = startAngle + step / 2;
                    const labelPoint = polarPoint(midAngle, LABEL_RADIUS);
                    const heartPoint = polarPoint(midAngle, HEART_RADIUS);

                    return (
                      <g key={segment.id}>
                        <path
                          d={segmentPath(startAngle, endAngle)}
                          fill={SEGMENT_FILLS[index % SEGMENT_FILLS.length]}
                          stroke="rgba(255,255,255,0.85)"
                          strokeWidth="1.5"
                        />
                        <text
                          x={labelPoint.x}
                          y={labelPoint.y}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize="12.5"
                          fontWeight={600}
                          fill="#9f3b5c"
                        >
                          {segment.label}
                        </text>
                        <g
                          transform={`translate(${heartPoint.x - 7} ${heartPoint.y - 6}) scale(0.58)`}
                          fill="rgba(196,84,120,0.26)"
                        >
                          <path d={HEART_PATH} />
                        </g>
                      </g>
                    );
                  })}
                  <circle
                    cx={CENTER}
                    cy={CENTER}
                    r={WHEEL_RADIUS}
                    fill="url(#surprise-wheel-sheen)"
                  />
                  <circle
                    cx={CENTER}
                    cy={CENTER}
                    r={WHEEL_RADIUS}
                    fill="none"
                    stroke="rgba(196,84,120,0.3)"
                    strokeWidth="2.5"
                  />
                  <circle
                    cx={CENTER}
                    cy={CENTER}
                    r={WHEEL_RADIUS + 7}
                    fill="none"
                    stroke="#e8c9a0"
                    strokeWidth="2"
                  />
                  {content.segments.map((segment, index) => {
                    const dot = polarPoint(index * step, WHEEL_RADIUS + 7);
                    return (
                      <circle
                        key={`${segment.id}-rim`}
                        cx={dot.x}
                        cy={dot.y}
                        r="2.6"
                        fill="#e8c9a0"
                      />
                    );
                  })}
                </svg>
              </motion.div>

              <div
                aria-hidden="true"
                className="absolute inset-0 grid place-items-center"
              >
                <motion.div
                  className="grid h-[29%] w-[29%] place-items-center rounded-full border border-rose-400/45 bg-cream-50 shadow-[0_10px_24px_-8px_rgba(196,84,120,0.45)]"
                  animate={
                    prefersReduced
                      ? { scale: 1 }
                      : isSpinning
                        ? { scale: [1, 1.07, 1] }
                        : stage === "revealed"
                          ? { scale: [1, 1.16, 1] }
                          : { scale: 1 }
                  }
                  transition={
                    isSpinning && !prefersReduced
                      ? { duration: 1.05, repeat: Infinity, ease: "easeInOut" }
                      : { duration: 0.65, ease }
                  }
                >
                  <Heart className="h-[44%] w-[44%] fill-rose-400 text-rose-400" />
                </motion.div>
              </div>
            </div>
          </div>
        </div>

        {/* Panel */}
        <div className="relative">
          <AnimatePresence mode="wait" initial={false}>
            {stage === "idle" || stage === "spinning" ? (
              <motion.div
                key="wheel-ready"
                initial={{ opacity: 0, y: prefersReduced ? 0 : 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: prefersReduced ? 0 : -10 }}
                transition={{ duration: fadeDuration, ease }}
                className="relative overflow-hidden rounded-[32px] border border-warm-300/45 bg-[#fffaf6]/95 p-6 text-center shadow-[0_22px_50px_-24px_rgba(196,84,120,0.28)] sm:p-8"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-[radial-gradient(circle,rgba(250,208,223,0.55)_0%,transparent_70%)]"
                />
                <div className="relative">
                  <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.24em] text-rose-500 sm:text-xs">
                    {content.eyebrow}
                  </p>
                  <h3 className="mt-1 font-display text-2xl font-medium text-ink-900 sm:text-3xl">
                    {content.title}
                  </h3>
                  <GoldDivider className="my-4" />
                  <p className="mx-auto max-w-sm text-sm leading-relaxed text-ink-700">
                    {isSpinning
                      ? "The wheel is turning. Let it choose something sweet."
                      : content.intro}
                  </p>

                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-[11px] uppercase tracking-[0.18em] text-ink-500">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/20 bg-white/80 px-3 py-1">
                      <Heart className="h-3 w-3 fill-rose-400 text-rose-400" />
                      {count} surprises
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/20 bg-white/80 px-3 py-1">
                      <Sparkles className="h-3 w-3 text-rose-400" />
                      one spin
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={spin}
                    disabled={isSpinning || count === 0}
                    aria-busy={isSpinning}
                    className="mt-6 inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-8 py-3 text-sm font-semibold text-cream-50 shadow-[0_16px_36px_-12px_rgba(196,84,120,0.5)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSpinning ? (
                      <RotateCcw className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    {isSpinning ? content.spinningLabel : content.spinLabel}
                  </button>
                </div>
              </motion.div>
            ) : null}

            {stage === "revealed" && result ? (
              <motion.div
                key="wheel-revealed"
                variants={revealContainer}
                initial="hidden"
                animate="show"
                exit="exit"
                className="silk-panel relative overflow-hidden rounded-[2rem] p-6 text-center sm:p-8"
              >
                <WheelCelebration />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -left-14 -top-14 h-44 w-44 rounded-full bg-blush-200/50 blur-3xl"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-16 -right-12 h-40 w-40 rounded-full bg-warm-200/40 blur-3xl"
                />
                <div className="relative z-10">
                  <motion.p
                    variants={revealItem}
                    className="font-sans text-[11px] font-semibold uppercase tracking-[0.24em] text-rose-500 sm:text-xs"
                  >
                    {content.revealedEyebrow}
                  </motion.p>
                  <motion.div
                    variants={revealItem}
                    className="relative mx-auto mt-3 grid h-16 w-16 place-items-center rounded-full border border-rose-400/35 bg-white/90 shadow-[0_12px_30px_-12px_rgba(196,84,120,0.55)]"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-2 rounded-full border border-warm-300/45"
                    />
                    <Heart className="h-7 w-7 fill-rose-400 text-rose-400" />
                    <Sparkles
                      aria-hidden="true"
                      className="absolute -right-1.5 -top-1.5 h-4 w-4 text-warm-300"
                    />
                  </motion.div>
                  <motion.h3
                    variants={revealItem}
                    className="mt-4 font-display text-2xl font-medium leading-snug text-ink-900 sm:text-3xl"
                  >
                    {result.title}
                  </motion.h3>
                  <motion.p
                    variants={revealItem}
                    className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-ink-700"
                  >
                    {result.note}
                  </motion.p>
                  {result.isSample ? (
                    <motion.p
                      variants={revealItem}
                      className="mt-3 text-[11px] uppercase tracking-[0.16em] text-rose-500/80"
                    >
                      Temporary sample surprise
                    </motion.p>
                  ) : null}

                  <motion.div
                    variants={revealItem}
                    className="mt-6 flex flex-wrap items-center justify-center gap-3"
                  >
                    <button
                      type="button"
                      onClick={spin}
                      className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-7 py-3 text-sm font-semibold text-cream-50 shadow-[0_14px_32px_-12px_rgba(196,84,120,0.5)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
                    >
                      <RotateCcw className="h-4 w-4" />
                      {content.replayLabel}
                    </button>
                    <button
                      type="button"
                      onClick={handleKeep}
                      className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full border border-rose-400/30 bg-white/85 px-6 py-3 text-sm font-medium text-rose-600 transition hover:border-rose-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
                    >
                      {content.keepLabel}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </motion.div>
                </div>
              </motion.div>
            ) : null}

            {stage === "complete" ? (
              <motion.div
                key="wheel-complete"
                initial={{ opacity: 0, y: prefersReduced ? 0 : 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: prefersReduced ? 0.2 : 0.4, ease }}
                className="glass-panel-rose relative overflow-hidden rounded-[32px] p-6 text-center sm:p-8"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-0 h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blush-200/55 blur-3xl"
                />
                <div className="relative">
                  <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.24em] text-rose-500 sm:text-xs">
                    a wish, kept close
                  </p>
                  <div className="relative mx-auto mt-3 grid h-14 w-14 place-items-center rounded-full border border-rose-400/35 bg-white/85">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-1.5 rounded-full border border-warm-300/45"
                    />
                    <Heart className="h-6 w-6 fill-rose-400 text-rose-400" />
                  </div>
                  <h3 className="mt-3 font-display text-2xl font-medium leading-snug text-ink-900 sm:text-3xl">
                    {content.completedTitle}
                  </h3>
                  <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-ink-700">
                    {content.completedLine}
                  </p>
                  <button
                    type="button"
                    onClick={spin}
                    className="mt-6 inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-7 py-3 text-sm font-semibold text-cream-50 shadow-[0_14px_32px_-12px_rgba(196,84,120,0.5)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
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

      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>

      <ul className="sr-only">
        <li>{content.title}</li>
        {content.segments.map((segment) => (
          <li key={`sr-${segment.id}`}>
            {segment.label}: {segment.title}
          </li>
        ))}
      </ul>
    </div>
  );
}
