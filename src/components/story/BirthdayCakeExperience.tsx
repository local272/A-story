"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { GoldDivider } from "@/components/design-system/GoldDivider";
import { BIRTHDAY_CAKE_CONTENT } from "@/lib/adventures/birthday-cake-data";

/** Stage drawing box. Every candle position below is a point in this box. */
const CHAPTER_SLUG = "birthday-cake";
const STAGE_W = 280;
const STAGE_VIEW_Y = 108;
const STAGE_VIEW_H = 240;

const CAKE_CX = 140;
const CANDLE_HEIGHT = 22;
const CANDLE_WIDTH = 7;

interface CandleLayout {
  id: string;
  index: number;
  cx: number;
  baseY: number;
  flameY: number;
  waxColor: string;
}

/** Three frosted candle rows, 7 / 5 / 3, spread so each flame stands apart. */
const CANDLE_COUNTS = [7, 5, 3];
const CANDLE_SPACING = [15.5, 18, 22];
const CANDLE_BASE_Y = [168, 176, 184];
const WAX_COLORS = ["#fff5f6", "#ffebe1", "#fff8f1"];

const CANDLES: CandleLayout[] = [];

CANDLE_COUNTS.forEach((rowCount, row) => {
  const spacing = CANDLE_SPACING[row];
  const baseY = CANDLE_BASE_Y[row];
  const startX = CAKE_CX - ((rowCount - 1) * spacing) / 2;

  for (let col = 0; col < rowCount; col += 1) {
    const cx = startX + col * spacing;

    CANDLES.push({
      id: `candle-${row}-${col}`,
      index: CANDLES.length,
      cx,
      baseY,
      flameY: baseY - CANDLE_HEIGHT - 7,
      waxColor: WAX_COLORS[row],
    });
  }
});

const CANDLE_COUNT = CANDLES.length;
const ALL_CANDLE_IDS = CANDLES.map((candle) => candle.id);

const lineUp = (start: number, count: number, step: number) =>
  Array.from({ length: count }, (_, i) => start + i * step);

/** Piped icing scallops along the front lip of each tier. */
const SCALLOPS = [
  { cy: 270, r: 9, xs: lineUp(38, 15, 14.5) },
  { cy: 222, r: 7, xs: lineUp(58, 12, 15) },
  { cy: 181, r: 5.6, xs: lineUp(86, 9, 15) },
];

/** Sugar pearl strings at the foot of each tier. */
const PEARLS = [
  { y: 311, r: 2, xs: lineUp(42, 15, 14) },
  { y: 265, r: 1.7, xs: lineUp(60, 12, 14.5) },
  { y: 216, r: 1.5, xs: lineUp(86, 8, 15) },
];

type ParticleKind = "petal" | "heart" | "confetti" | "spark";

interface CelebrationParticle {
  id: number;
  kind: ParticleKind;
  left: number;
  top: number;
  driftX: number;
  driftY: number;
  rotate: number;
  delay: number;
  duration: number;
  size: number;
  color: string;
}

const PARTICLE_COLORS = {
  petal: ["#f7b6c6", "#f9c9d4", "#ef9fb4", "#fbd7dd"],
  heart: ["#ec8fa8", "#f4afc0", "#e07a97"],
  confetti: ["#f6b8c5", "#fcd6cd", "#f9e6d4", "#f2a1b7", "#ffe9d9"],
  spark: ["#fbe3c4", "#fff3dd", "#f7d5c0"],
};

function makeRandom(seed: number) {
  let value = seed % 2147483647;
  if (value <= 0) value += 2147483646;

  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

function makeCelebration(seed: number): CelebrationParticle[] {
  const random = makeRandom(seed);
  const particles: CelebrationParticle[] = [];

  const push = (
    kind: ParticleKind,
    count: number,
    plan: (value: number) => Omit<CelebrationParticle, "id" | "kind">,
  ) => {
    for (let i = 0; i < count; i += 1) {
      particles.push({
        id: particles.length,
        kind,
        ...plan(random()),
      });
    }
  };

  // Petals drift down close to the cake, above the words.
  push("petal", 14, (value) => ({
    left: 10 + value * 80,
    top: -4 + random() * 18,
    driftX: (random() - 0.5) * 90,
    driftY: 60 + random() * 55,
    rotate: (random() - 0.5) * 260,
    delay: random() * 0.9,
    duration: 3.4 + random() * 1.6,
    size: 7 + random() * 5,
    color: PARTICLE_COLORS.petal[Math.floor(random() * PARTICLE_COLORS.petal.length)],
  }));

  // Hearts rise from the cake, as a warm answer to the wish.
  push("heart", 12, (value) => ({
    left: 32 + value * 36,
    top: 36 + random() * 16,
    driftX: (random() - 0.5) * 50,
    driftY: -(60 + random() * 50),
    rotate: (random() - 0.5) * 40,
    delay: 0.15 + random() * 1.1,
    duration: 2.6 + random() * 1.2,
    size: 10 + random() * 8,
    color: PARTICLE_COLORS.heart[Math.floor(random() * PARTICLE_COLORS.heart.length)],
  }));

  // Confetti falls in a soft curtain around the cake only, so it never
  // reaches the headline or the copy below.
  push("confetti", 26, (value) => ({
    left: 10 + value * 80,
    top: -8 + random() * 18,
    driftX: (random() - 0.5) * 60,
    driftY: 55 + random() * 45,
    rotate: 90 + random() * 320,
    delay: random() * 1.1,
    duration: 3.2 + random() * 1.8,
    size: 4 + random() * 3,
    color:
      PARTICLE_COLORS.confetti[Math.floor(random() * PARTICLE_COLORS.confetti.length)],
  }));

  // Delicate champagne sparkles rest near the cake light.
  push("spark", 20, (value) => ({
    left: 24 + value * 52,
    top: 24 + random() * 26,
    driftX: (random() - 0.5) * 16,
    driftY: -(8 + random() * 20),
    rotate: 0,
    delay: random() * 1.4,
    duration: 1.8 + random() * 1.4,
    size: 3 + random() * 3,
    color: PARTICLE_COLORS.spark[Math.floor(random() * PARTICLE_COLORS.spark.length)],
  }));

  return particles;
}

type Scene =
  | "dream"
  | "reveal"
  | "candles"
  | "wish"
  | "pause"
  | "celebration"
  | "finale";

interface CakeSceneProps {
  content: typeof BIRTHDAY_CAKE_CONTENT;
  onCompleted?: (chapterSlug: string) => boolean | void;
  onReturn?: () => void;
  isChapterCompleted?: boolean;
  ownerPreview?: boolean;
}

function CakeScene({
  content,
  onCompleted,
  onReturn,
  isChapterCompleted = false,
  ownerPreview = false,
}: CakeSceneProps) {
  const reducedMotion = useReducedMotion();

  const [scene, setScene] = useState<Scene>("dream");
  const [wishText, setWishText] = useState("");
  const [wished, setWished] = useState(false);
  const [litIds, setLitIds] = useState<Set<string>>(() => new Set());
  const [particles, setParticles] = useState(() => makeCelebration(7));

  const timers = useRef<number[]>([]);
  const completionSignalledRef = useRef(false);
  const autoReturnScheduledRef = useRef(false);

  const clearTimers = useCallback(() => {
    for (const timer of timers.current) {
      window.clearTimeout(timer);
    }
    timers.current = [];
  }, []);

  const later = useCallback((run: () => void, ms: number) => {
    const timer = window.setTimeout(run, ms);
    timers.current.push(timer);
  }, []);

  const celebrate = useCallback(() => {
    setWished(true);
    // Every celebration starts with dark candles, so the copy and the cake
    // always agree, even when the wish itself started the celebration.
    setLitIds(new Set());
    clearTimers();
    later(() => setScene("pause"), 350);
    later(() => setScene("celebration"), 1400);
    later(() => setScene("finale"), 3600);
    // Completion belongs to the celebration event, never to returning.
    // Owner preview shows the celebration but never writes guest progress
    // and never returns automatically.
    if (!isChapterCompleted && !completionSignalledRef.current) {
      completionSignalledRef.current = true;
      if (!ownerPreview) {
        const saved = onCompleted?.(CHAPTER_SLUG);
        if (saved === false) {
          completionSignalledRef.current = false;
        } else if (!autoReturnScheduledRef.current) {
          autoReturnScheduledRef.current = true;
          later(() => onReturn?.(), 9400);
        }
      }
    }
  }, [clearTimers, isChapterCompleted, later, onCompleted, onReturn, ownerPreview]);

  const runTimeline = useCallback(() => {
    clearTimers();
    setWished(false);
    setWishText("");
    setLitIds(new Set());
    setParticles(makeCelebration(Date.now() % 100000));
    setScene("dream");

    later(() => setScene("reveal"), 1200);
    later(() => {
      setScene("candles");
      setLitIds(new Set(ALL_CANDLE_IDS));
    }, 2200);
    later(() => setScene("wish"), 3200);
  }, [clearTimers, later]);

  useEffect(() => {
    // Start the scene sequence after the first paint.
    const timer = window.setTimeout(runTimeline, 0);
    return () => window.clearTimeout(timer);
  }, [runTimeline]);

  useEffect(() => clearTimers, [clearTimers]);

  const canBlow = (scene === "candles" || scene === "wish") && !wished;

  const blowOne = useCallback(
    (id: string) => {
      if (!canBlow) return;

      const next = new Set(litIds);
      next.delete(id);
      setLitIds(next);

      if (next.size === 0) {
        celebrate();
      }
    },
    [canBlow, celebrate, litIds],
  );

  const blowAll = useCallback(() => {
    if (!canBlow) return;
    setLitIds(new Set());
    celebrate();
  }, [canBlow, celebrate]);

  // Space blows out every candle. Ignore it while typing a wish.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== " " && event.key !== "Spacebar") return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON") return;
      if (!canBlow) return;
      event.preventDefault();
      blowAll();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [blowAll, canBlow]);

  const handleWishSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!wishText.trim() || wished) return;
    celebrate();
  };

  const candlesLit = litIds.size;
  const isFinaleScene =
    scene === "pause" || scene === "celebration" || scene === "finale";
  const blowHint =
    candlesLit > 1
      ? `Blow out the candles: ${candlesLit} still glowing. Tap a flame, or press Space.`
      : "One last flame. Tap it, or press Space.";

  return (
    <div className="relative mx-auto flex min-h-[54vh] w-full max-w-[760px] flex-col items-center justify-center overflow-hidden rounded-[2rem] border border-rose-200/80 bg-[radial-gradient(circle_at_50%_28%,#fffcfa_0%,#fdeef1_46%,#f6d3dc_100%)] px-4 pb-9 pt-7 text-center shadow-[0_36px_90px_-52px_rgba(190,90,120,0.6)] sm:min-h-[60vh] sm:px-10 sm:pt-9">
      {/* Soft light from above, then a warm blush blush at the base */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(255,255,255,0.85)_0%,rgba(255,255,255,0)_58%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_102%,rgba(233,138,166,0.32)_0%,rgba(233,138,166,0)_62%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(160deg,rgba(255,255,255,0.55)_0%,rgba(255,255,255,0)_38%)]"
      />

      {/* Celebration layer, held inside the upper scene band so no particle
          reaches the words. */}
      <AnimatePresence>
        {scene === "celebration" || scene === "finale" ? (
          <motion.div
            key={`particles-${scene}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[38%] overflow-hidden sm:h-[44%]"
            aria-hidden="true"
          >
            {particles.map((particle) => {
              const shared = {
                initial: { opacity: 0, x: 0, y: 0, rotate: 0 },
                animate: reducedMotion
                  ? { opacity: 0.4 }
                  : {
                      opacity: [0, 1, 1, 0],
                      x: particle.driftX,
                      y: particle.driftY,
                      rotate: particle.rotate,
                    },
                transition: {
                  duration: reducedMotion ? 0.4 : particle.duration,
                  delay: reducedMotion ? 0 : particle.delay,
                  ease: "easeOut" as const,
                },
                style: {
                  left: `${particle.left}%`,
                  top: `${particle.top}%`,
                },
                className: "absolute",
              };

              if (particle.kind === "heart") {
                return (
                  <motion.svg
                    key={particle.id}
                    width={particle.size}
                    height={particle.size}
                    viewBox="0 0 24 24"
                    fill={particle.color}
                    {...shared}
                  >
                    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                  </motion.svg>
                );
              }

              if (particle.kind === "spark") {
                return (
                  <motion.span
                    key={particle.id}
                    {...shared}
                    animate={
                      reducedMotion
                        ? { opacity: 0.45 }
                        : { opacity: [0, 0.95, 0.25, 0.8, 0], scale: [0.6, 1, 0.7, 1] }
                    }
                    className="absolute rounded-full"
                    style={{
                      left: `${particle.left}%`,
                      top: `${particle.top}%`,
                      width: particle.size,
                      height: particle.size,
                      backgroundColor: particle.color,
                      boxShadow: `0 0 ${particle.size * 2}px ${particle.size}px rgba(250,214,182,0.75)`,
                    }}
                  />
                );
              }

              if (particle.kind === "petal") {
                return (
                  <motion.span
                    key={particle.id}
                    {...shared}
                    className="absolute block"
                    style={{
                      left: `${particle.left}%`,
                      top: `${particle.top}%`,
                      width: particle.size,
                      height: particle.size * 1.5,
                      backgroundColor: particle.color,
                      borderRadius: "60% 60% 60% 60% / 70% 70% 40% 40%",
                      opacity: 0.9,
                    }}
                  />
                );
              }

              return (
                <motion.span
                  key={particle.id}
                  {...shared}
                  className="absolute block rounded-[1px]"
                  style={{
                    left: `${particle.left}%`,
                    top: `${particle.top}%`,
                    width: particle.size,
                    height: particle.size * 1.8,
                    backgroundColor: particle.color,
                  }}
                />
              );
            })}
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* The blow-out breath: a rose bloom over the cake, then the celebration */}
      {scene === "pause" ? (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-0 flex h-[38%] items-start justify-center sm:h-[44%]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.span
            className="mt-[14%] block h-[42%] w-[72%] rounded-full bg-[radial-gradient(circle,rgba(245,168,188,0.55)_0%,rgba(245,168,188,0)_70%)] blur-2xl"
            initial={reducedMotion ? { opacity: 0.5 } : { scale: 0.55, opacity: 0.9 }}
            animate={reducedMotion ? { opacity: 0.5 } : { scale: 1.25, opacity: 0 }}
            transition={{ duration: 1.7, ease: "easeOut" }}
          />
        </motion.div>
      ) : null}

      <div className="relative z-10 mx-auto w-full">
        <div
          className={`relative mx-auto transition-all duration-700 ${
            isFinaleScene ? "w-[250px] sm:w-[366px]" : "w-[320px] sm:w-[430px]"
          }`}
        >
          <svg
            viewBox={`0 ${STAGE_VIEW_Y} ${STAGE_W} ${STAGE_VIEW_H}`}
            className="h-auto w-full overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="tier-blush" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fff4f0" />
                <stop offset="52%" stopColor="#f9dbdb" />
                <stop offset="100%" stopColor="#eeb0bb" />
              </linearGradient>
              <linearGradient id="tier-cream" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fffbf6" />
                <stop offset="55%" stopColor="#fbe3de" />
                <stop offset="100%" stopColor="#f2c8cf" />
              </linearGradient>
              <linearGradient id="tier-peach" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fffdf7" />
                <stop offset="55%" stopColor="#fce6da" />
                <stop offset="100%" stopColor="#f5cdc6" />
              </linearGradient>
              <linearGradient id="frosting-top" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#fdf0f0" />
              </linearGradient>
              <linearGradient id="tier-shade" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#b96c84" stopOpacity="0" />
                <stop offset="62%" stopColor="#b96c84" stopOpacity="0.05" />
                <stop offset="100%" stopColor="#b96c84" stopOpacity="0.28" />
              </linearGradient>
              <linearGradient id="ribbon-blush" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f8becb" />
                <stop offset="100%" stopColor="#eea3b5" />
              </linearGradient>
              <radialGradient id="flame-outer">
                <stop offset="0%" stopColor="#fffdf2" />
                <stop offset="42%" stopColor="#ffe6a6" />
                <stop offset="100%" stopColor="#f6a469" />
              </radialGradient>
              <radialGradient id="candle-glow">
                <stop offset="0%" stopColor="#ffd9a6" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#ffd9a6" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="cake-light">
                <stop offset="0%" stopColor="#ffe3d3" stopOpacity="0.55" />
                <stop offset="60%" stopColor="#f7d3d6" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#f7d3d6" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Warm light pool behind the cake */}
            <ellipse cx={CAKE_CX} cy={210} rx={150} ry={140} fill="url(#cake-light)" />

            {/* Plate, soft cast shadow and a warm glow under the cake */}
            <ellipse cx={CAKE_CX} cy={336} rx={124} ry={13} fill="#b9707f" opacity="0.16" />
            <ellipse cx={CAKE_CX} cy={330} rx={112} ry={11} fill="#c98b9b" opacity="0.3" />
            <ellipse cx={CAKE_CX} cy={324} rx={114} ry={11} fill="#f7ccd5" />
            <ellipse cx={CAKE_CX} cy={319} rx={110} ry={8} fill="#fff6f4" />
            <ellipse cx={CAKE_CX} cy={314} rx={82} ry={7} fill="#f9d9c8" opacity="0.55" />

            {/* Bottom tier */}
            <rect x={28} y={266} width={224} height={48} rx={20} fill="url(#tier-blush)" />
            <rect x={28} y={266} width={224} height={48} rx={20} fill="url(#tier-shade)" />
            <ellipse
              cx={CAKE_CX}
              cy={266}
              rx={112}
              ry={20}
              fill="url(#frosting-top)"
              stroke="#eec3ca"
              strokeWidth={1.2}
            />
            <rect
              x={34}
              y={296}
              width={212}
              height={7}
              rx={3.5}
              fill="url(#ribbon-blush)"
              opacity={0.75}
            />

            {/* Middle tier */}
            <rect x={52} y={218} width={176} height={54} rx={18} fill="url(#tier-cream)" />
            <rect x={52} y={218} width={176} height={54} rx={18} fill="url(#tier-shade)" />
            <ellipse
              cx={CAKE_CX}
              cy={218}
              rx={88}
              ry={17}
              fill="url(#frosting-top)"
              stroke="#eec3ca"
              strokeWidth={1.2}
            />
            <rect
              x={58}
              y={246}
              width={164}
              height={6}
              rx={3}
              fill="url(#ribbon-blush)"
              opacity={0.7}
            />

            {/* Top tier */}
            <rect x={78} y={176} width={124} height={48} rx={16} fill="url(#tier-peach)" />
            <rect x={78} y={176} width={124} height={48} rx={16} fill="url(#tier-shade)" />
            <ellipse
              cx={CAKE_CX}
              cy={176}
              rx={62}
              ry={14}
              fill="url(#frosting-top)"
              stroke="#eec3ca"
              strokeWidth={1.2}
            />
            <rect
              x={82}
              y={200}
              width={116}
              height={5}
              rx={2.5}
              fill="url(#ribbon-blush)"
              opacity={0.65}
            />

            {/* Piped frosting lips */}
            {SCALLOPS.map((row, rowIndex) => (
              <g key={`scallop-${rowIndex}`} fill="#fffdfc" stroke="#f5dadd" strokeWidth={0.7}>
                {row.xs.map((cx, i) => (
                  <circle key={`${rowIndex}-${i}`} cx={cx} cy={row.cy} r={row.r} />
                ))}
              </g>
            ))}

            {/* Sugar pearl strings */}
            {PEARLS.map((row, rowIndex) => (
              <g key={`pearl-${rowIndex}`} fill="#fff5f2" opacity={0.95}>
                {row.xs.map((cx, i) => (
                  <circle key={`${rowIndex}-${i}`} cx={cx} cy={row.y} r={row.r} />
                ))}
              </g>
            ))}

            {/* Small rose accents on the bottom tier */}
            <g opacity={0.9}>
              {lineUp(64, 6, 30).map((cx, i) => (
                <g key={`rose-${i}`}>
                  <circle cx={cx} cy={294} r={5.4} fill="#f6c3ce" />
                  <circle cx={cx - 2.4} cy={292.6} r={2.6} fill="#fbdde3" />
                  <circle cx={cx + 2.2} cy={293} r={2.4} fill="#fbdde3" />
                  <circle cx={cx} cy={295.6} r={2.2} fill="#f2aebe" />
                </g>
              ))}
            </g>

            {/* Blush heart pressed into the middle tier */}
            <path
              d="M 140 244 c -3 -4 -9 -4 -11 0 c -2 4 1 7 11 13 c 10 -6 13 -9 11 -13 c -2 -4 -8 -4 -11 0 z"
              fill="#f6b4c4"
              opacity={0.8}
            />

            {/* Warm light gathered over the candle row */}
            <ellipse
              cx={CAKE_CX}
              cy={152}
              rx={94}
              ry={26}
              fill="url(#candle-glow)"
              opacity={0.7}
            />

            {/* Candles */}
            {CANDLES.map((candle) => {
              const lit = litIds.has(candle.id);

              return (
                <g key={candle.id}>
                  <line
                    x1={candle.cx}
                    y1={candle.baseY - CANDLE_HEIGHT}
                    x2={candle.cx}
                    y2={candle.baseY - CANDLE_HEIGHT - 3.5}
                    stroke="#9c7264"
                    strokeWidth={1}
                  />
                  <rect
                    x={candle.cx - CANDLE_WIDTH / 2}
                    y={candle.baseY - CANDLE_HEIGHT}
                    width={CANDLE_WIDTH}
                    height={CANDLE_HEIGHT}
                    rx={3}
                    fill={candle.waxColor}
                    stroke="#eccfc9"
                    strokeWidth={0.7}
                  />
                  <rect
                    x={candle.cx - CANDLE_WIDTH / 2}
                    y={candle.baseY - CANDLE_HEIGHT / 2 - 2}
                    width={CANDLE_WIDTH}
                    height={1.6}
                    fill="#f3c2ce"
                    opacity={0.75}
                  />

                  {lit ? (
                    <motion.g
                      style={{ transformOrigin: `${candle.cx}px ${candle.flameY}px` }}
                      animate={
                        reducedMotion
                          ? undefined
                          : { rotate: [-2.4, 2.4, -2.4] }
                      }
                      transition={{
                        duration: 1.8 + (candle.index % 5) * 0.18,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                    >
                      <ellipse
                        cx={candle.cx}
                        cy={candle.flameY}
                        rx={13}
                        ry={16}
                        fill="url(#candle-glow)"
                      />
                      <ellipse
                        cx={candle.cx}
                        cy={candle.flameY}
                        rx={3.9}
                        ry={7.4}
                        fill="url(#flame-outer)"
                      />
                      <ellipse
                        cx={candle.cx}
                        cy={candle.flameY + 1.4}
                        rx={1.8}
                        ry={3.6}
                        fill="#fffdf5"
                      />
                    </motion.g>
                  ) : (
                    <motion.circle
                      key={`smoke-${candle.id}`}
                      cx={candle.cx}
                      cy={candle.flameY - 2}
                      r={1.7}
                      fill="#dcc4c6"
                      initial={{ opacity: 0.55, cy: candle.flameY - 2 }}
                      animate={
                        reducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, cy: candle.flameY - 24 }
                      }
                      transition={{ duration: 1.5, ease: "easeOut" }}
                    />
                  )}
                </g>
              );
            })}
          </svg>

          {/* Tap and keyboard targets, aligned to the flames */}
          {CANDLES.map((candle) => {
            const lit = litIds.has(candle.id);

            return (
              <button
                key={candle.id}
                type="button"
                onClick={() => blowOne(candle.id)}
                disabled={!lit || wished}
                aria-label={
                  lit
                    ? `Blow out candle ${candle.index + 1} of ${CANDLE_COUNT}`
                    : `Candle ${candle.index + 1} is out`
                }
                style={{
                  left: `${(candle.cx / STAGE_W) * 100}%`,
                  top: `${((candle.flameY - STAGE_VIEW_Y) / STAGE_VIEW_H) * 100}%`,
                }}
                className="pointer-events-none absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
              />
            );
          })}

          {/* A tap anywhere on the candle row blows out the next flame. The
              flames sit close together, so one generous target is easier to
              hit than fifteen small ones. */}
          <button
            type="button"
            onClick={() => {
              const nextLit = CANDLES.find((candle) => litIds.has(candle.id));
              if (nextLit) blowOne(nextLit.id);
            }}
            disabled={!canBlow || candlesLit === 0}
            aria-label="Blow out a candle"
            className="absolute left-0 top-[9%] h-[25%] w-full cursor-pointer rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 disabled:cursor-default"
          />
        </div>

        <div className="mx-auto mt-5 max-w-[560px] px-1 text-center">
          <AnimatePresence mode="wait">
            {scene === "dream" && (
              <motion.div
                key="dream"
                initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -10 }}
                transition={{ duration: 0.4 }}
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-rose-400">
                  {content.eyebrow}
                </p>
                <p className="mt-3 font-display text-3xl leading-snug text-rose-700 sm:text-4xl">
                  {content.title}
                </p>
                <GoldDivider className="my-5" />
                <p className="font-script text-lg italic leading-relaxed text-rose-500 sm:text-xl">
                  {content.intro}
                </p>
              </motion.div>
            )}

            {scene === "reveal" && (
              <motion.div
                key="reveal"
                initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
                transition={{ duration: 0.45 }}
              >
                <p className="font-display text-3xl leading-snug text-rose-700 sm:text-4xl">
                  {content.title}
                </p>
                <GoldDivider className="my-5" />
                <p className="font-script text-lg italic leading-relaxed text-rose-500 sm:text-xl">
                  {content.subtitle}
                </p>
              </motion.div>
            )}

            {scene === "candles" && (
              <motion.div
                key="candles"
                initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
                transition={{ duration: 0.45 }}
              >
                <p className="font-display text-3xl leading-snug text-rose-700 sm:text-4xl">
                  {content.title}
                </p>
                <GoldDivider className="my-5" />
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-rose-400">
                  The candles are awake.
                </p>
              </motion.div>
            )}

            {scene === "wish" && (
              <motion.div
                key="wish"
                initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -10 }}
                transition={{ duration: 0.4 }}
              >
                <p className="font-display text-3xl leading-snug text-rose-700 sm:text-4xl">
                  {content.invitationLabel}
                </p>
                <GoldDivider className="my-5" />

                <p className="font-script text-lg italic leading-relaxed text-rose-500 sm:text-xl">
                  {content.wishPrompt} {content.lovedOneName}?
                </p>

                <form
                  className="mx-auto mt-4 flex w-full max-w-sm flex-col items-center gap-2.5"
                  onSubmit={handleWishSubmit}
                  aria-label="Type your wish"
                >
                  <input
                    type="text"
                    value={wishText}
                    onChange={(event) => setWishText(event.target.value)}
                    placeholder={content.wishPlaceholder}
                    className="w-full rounded-full border border-rose-200 bg-white/90 px-5 py-2.5 text-sm text-ink-800 shadow-[inset_0_1px_2px_rgba(190,120,140,0.12)] placeholder:text-rose-300 focus:outline-none focus:ring-2 focus:ring-rose-300"
                    aria-label="Your wish"
                    maxLength={120}
                    autoComplete="off"
                  />
                  <button
                    type="submit"
                    disabled={wished}
                    className="cursor-pointer rounded-full bg-rose-500 px-6 py-2 text-sm font-medium text-cream-50 shadow-[0_10px_24px_-12px_rgba(196,84,120,0.8)] transition hover:bg-rose-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 disabled:cursor-default disabled:opacity-70"
                  >
                    Lock the wish
                  </button>
                </form>

                <p className="mx-auto mt-5 max-w-sm text-xs leading-relaxed text-ink-600">
                  {content.blowHint}
                </p>
                <p className="mt-1.5 text-xs text-rose-400">{blowHint}</p>
              </motion.div>
            )}

            {(scene === "pause" || scene === "celebration") && (
              <motion.div
                key={scene}
                initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -12 }}
                transition={{ duration: 0.45 }}
              >
                <p className="font-display text-4xl font-medium leading-[1.05] tracking-tight text-rose-600 sm:text-6xl">
                  {content.celebrationTitle}
                </p>
                <GoldDivider className="my-5" />
                <p className="mx-auto max-w-sm font-script text-xl italic leading-relaxed text-rose-500 sm:text-2xl">
                  {content.celebrationSubtitle}
                </p>
                <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-700 sm:text-base">
                  {content.celebrationLine}
                </p>
              </motion.div>
            )}

            {scene === "finale" && (
              <motion.div
                key="finale"
                initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -14 }}
                transition={{ duration: 0.45 }}
              >
                <p className="font-display text-4xl font-medium leading-[1.05] tracking-tight text-rose-600 sm:text-6xl">
                  {content.celebrationTitle}
                </p>
                <GoldDivider className="my-5" />
                <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-rose-400">
                  {content.finaleEyebrow}
                </p>
                <p className="mt-2 font-display text-xl leading-snug text-rose-700 sm:text-2xl">
                  {content.finaleTitle}
                </p>
                <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-700">
                  {content.finaleLine}
                </p>
                <p className="mt-4 text-xs tracking-[0.16em] uppercase text-rose-400/90">
                  {content.isSampleContent
                    ? `sample words for ${content.lovedOneName}`
                    : `for ${content.lovedOneName}`}
                </p>

                <button
                  type="button"
                  onClick={runTimeline}
                  className="mt-6 cursor-pointer rounded-full bg-rose-500 px-6 py-2 text-sm font-medium text-cream-50 shadow-[0_10px_24px_-12px_rgba(196,84,120,0.8)] transition hover:bg-rose-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                >
                  {content.replayLabel}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {wished && wishText.trim() ? (
          <div
            className="mx-auto mt-5 max-w-md text-center font-script text-lg italic leading-relaxed text-rose-600 sm:text-xl"
            aria-live="polite"
          >
            {content.wishRevealPrefix}{" "}
            <span className="text-rose-800">{wishText}</span>{" "}
            {content.wishRevealSuffix}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default function BirthdayCakeExperience({
  onCompleted,
  onReturn,
  isChapterCompleted = false,
  ownerPreview = false,
}: {
  onCompleted?: (chapterSlug: string) => boolean | void;
  onReturn?: () => void;
  isChapterCompleted?: boolean;
  ownerPreview?: boolean;
}) {
  return (
    <CakeScene
      content={BIRTHDAY_CAKE_CONTENT}
      onCompleted={onCompleted}
      onReturn={onReturn}
      isChapterCompleted={isChapterCompleted}
      ownerPreview={ownerPreview}
    />
  );
}
