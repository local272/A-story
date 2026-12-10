"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

type IntroPhase = "aim" | "flight" | "impact" | "tree" | "done";

interface CanopyHeart {
  id: number;
  cx: number;
  cy: number;
  size: number;
  color: string;
  rotate: number;
  delay: number;
}

const CANOPY_COLORS = [
  "#f48fb1",
  "#f8bbd0",
  "#f06292",
  "#fce4ec",
  "#f5b799",
  "#e57373",
  "#fff1eb",
];

// Deterministic heart-shaped tree canopy (viewBox 0 0 320 300)
const CANOPY_HEARTS: CanopyHeart[] = Array.from({ length: 62 }, (_, i) => {
  const t = ((i % 24) / 24) * Math.PI * 2;
  const ring = i < 24 ? 1.0 : i < 46 ? 0.68 : 0.36;
  const hx = 16 * Math.pow(Math.sin(t), 3);
  const hy = -(
    13 * Math.cos(t) -
    5 * Math.cos(2 * t) -
    2 * Math.cos(3 * t) -
    Math.cos(4 * t)
  );
  const jx = (((i * 37) % 15) - 7) * 1.1;
  const jy = (((i * 53) % 15) - 7) * 1.1;

  return {
    id: i,
    cx: 160 + hx * 5.4 * ring + jx,
    cy: 112 + hy * 5.2 * ring + jy,
    size: 11 + (i % 4) * 3,
    color: CANOPY_COLORS[i % CANOPY_COLORS.length],
    rotate: ((i * 29) % 40) - 20,
    delay: 0.75 + (i % 18) * 0.04,
  };
});

// Deterministic impact burst vectors
const IMPACT_BURST = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2;
  const dist = 70 + (i % 3) * 36;
  return {
    id: i,
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist,
    size: 12 + (i % 3) * 5,
    color: CANOPY_COLORS[i % CANOPY_COLORS.length],
  };
});

interface CupidHeartIntroProps {
  onComplete: () => void;
}

export function CupidHeartIntro({ onComplete }: CupidHeartIntroProps) {
  const prefersReduced = useReducedMotion();
  const [phase, setPhase] = useState<IntroPhase>("aim");
  const [pull, setPull] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);

  const launchSequence = useCallback(() => {
    if (phase !== "aim") return;

    if (prefersReduced) {
      setPhase("tree");
      window.setTimeout(() => onComplete(), 1600);
      return;
    }

    setPhase("flight");
  }, [onComplete, phase, prefersReduced]);

  useEffect(() => {
    if (phase === "flight") {
      const tImpact = window.setTimeout(() => setPhase("impact"), 460);
      return () => window.clearTimeout(tImpact);
    }
    if (phase === "impact") {
      const tTree = window.setTimeout(() => setPhase("tree"), 900);
      return () => window.clearTimeout(tTree);
    }
    if (phase === "tree") {
      const tDone = window.setTimeout(() => {
        setPhase("done");
        onComplete();
      }, 2600);
      return () => window.clearTimeout(tDone);
    }
  }, [phase, onComplete]);

  const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (phase !== "aim") return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStartRef.current = { x: event.clientX, y: event.clientY };
    setIsDragging(true);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!isDragging || !dragStartRef.current || phase !== "aim") return;
    const dx = event.clientX - dragStartRef.current.x;
    const dy = event.clientY - dragStartRef.current.y;
    const dist = Math.hypot(dx, dy);
    const maxDist = 72;
    const scale = dist > maxDist ? maxDist / dist : 1;
    setPull({ x: dx * scale, y: dy * scale });
  };

  const handlePointerUp = () => {
    if (!isDragging || phase !== "aim") return;
    setIsDragging(false);
    dragStartRef.current = null;
    setPull({ x: 0, y: 0 });
    launchSequence();
  };

  const pullDist = Math.hypot(pull.x, pull.y);
  const tension = Math.min(1, pullDist / 72);
  // Bow naturally points up-right (-42deg) toward center heart and tilts with drag
  const bowAngleDeg = -42 + (pull.y - pull.x) * 0.16;
  const bowBend = tension * 7;

  return (
    <div className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden bg-[linear-gradient(155deg,#fffaf6_0%,#fde8e4_52%,#fad6db_100%)] text-ink-900 select-none">
      {/* Gentle ambient floating sparkles */}
      {!prefersReduced ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          {[
            { left: "18%", top: "24%", delay: 0 },
            { left: "80%", top: "22%", delay: 1.2 },
            { left: "26%", top: "70%", delay: 0.7 },
            { left: "74%", top: "68%", delay: 1.8 },
          ].map((s, idx) => (
            <motion.span
              key={idx}
              style={{ left: s.left, top: s.top }}
              animate={{ opacity: [0.2, 0.75, 0.2], y: [-6, -22, -6] }}
              transition={{
                duration: 6 + idx,
                delay: s.delay,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="absolute h-2 w-2 rotate-45 rounded-[2px] bg-warm-300/80 shadow-[0_0_10px_rgba(240,185,150,0.8)]"
            />
          ))}
        </div>
      ) : null}

      <AnimatePresence mode="wait">
        {/* STAGE 1: Interactive Pull & Release Bow + Heart Target + Impact Burst */}
        {(phase === "aim" || phase === "flight" || phase === "impact") && (
          <motion.div
            key="intro-aim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="relative flex h-dvh w-full max-w-4xl flex-col items-center justify-center px-6"
          >
            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{
                opacity: phase === "aim" ? 0.85 : 0,
                y: phase === "aim" ? 0 : -6,
              }}
              transition={{ duration: 0.35 }}
              className="mb-6 font-display text-lg italic tracking-wide text-ink-700 sm:text-xl"
            >
              a little something, for you
            </motion.p>

            {/* Glowing Heart Target + Impact Ripple & Burst */}
            <div className="relative mb-12 flex items-center justify-center">
              {phase === "impact" ? (
                <>
                  {/* Expanding rose-blush ripple */}
                  <motion.span
                    aria-hidden="true"
                    initial={{ scale: 0.4, opacity: 0.75 }}
                    animate={{ scale: 9, opacity: 0 }}
                    transition={{ duration: 0.85, ease: "easeOut" }}
                    className="pointer-events-none absolute h-24 w-24 rounded-full bg-rose-400/35"
                  />
                  {/* Heart burst particles */}
                  {IMPACT_BURST.map((b) => (
                    <motion.svg
                      key={b.id}
                      width={b.size}
                      height={b.size}
                      viewBox="0 0 24 24"
                      fill={b.color}
                      initial={{ x: 0, y: 0, scale: 0.3, opacity: 1 }}
                      animate={{ x: b.x, y: b.y, scale: 1.1, opacity: 0 }}
                      transition={{ duration: 0.8, ease: "easeOut" }}
                      className="pointer-events-none absolute"
                    >
                      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                    </motion.svg>
                  ))}
                </>
              ) : null}

              <motion.button
                type="button"
                onClick={launchSequence}
                aria-label="Send love arrow to the heart"
                animate={
                  phase === "impact"
                    ? { scale: [1.35, 0], opacity: 0 }
                    : phase === "flight"
                      ? { scale: [1, 1.24] }
                      : isDragging
                        ? { scale: 1 + tension * 0.16 }
                        : prefersReduced
                          ? { scale: 1 }
                          : { scale: [1, 1.07, 1] }
                }
                transition={
                  phase === "impact"
                    ? { duration: 0.45, ease: "easeOut" }
                    : isDragging
                      ? { duration: 0.08 }
                      : { duration: 2.5, repeat: Infinity, ease: "easeInOut" }
                }
                className="relative cursor-pointer rounded-full p-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60"
              >
                <span
                  aria-hidden="true"
                  style={{ opacity: 0.3 + tension * 0.45 }}
                  className="pointer-events-none absolute inset-0 rounded-full bg-rose-400 blur-2xl transition-opacity"
                />
                <svg
                  viewBox="0 0 120 110"
                  className="relative h-24 w-24 drop-shadow-[0_14px_26px_rgba(196,84,120,0.4)] sm:h-28 sm:w-28"
                >
                  <defs>
                    <radialGradient
                      id="introHeartGrad"
                      cx="38%"
                      cy="32%"
                      r="70%"
                    >
                      <stop offset="0%" stopColor="#ffc4d6" />
                      <stop offset="48%" stopColor="#f06292" />
                      <stop offset="100%" stopColor="#ad2e58" />
                    </radialGradient>
                  </defs>
                  <path
                    d="M60 100 C60 100 12 68 12 34 C12 16 26 4 42 4 C51 4 57 9 60 15 C63 9 69 4 78 4 C94 4 108 16 108 34 C108 68 60 100 60 100 Z"
                    fill="url(#introHeartGrad)"
                  />
                  <ellipse
                    cx="38"
                    cy="26"
                    rx="9"
                    ry="5"
                    transform="rotate(-25 38 26)"
                    fill="rgba(255,255,255,0.45)"
                  />
                </svg>
              </motion.button>
            </div>

            {/* Interactive Bow & Arrow with Tension Ring & Dotted Aim Line */}
            <div className="absolute bottom-14 left-6 sm:bottom-16 sm:left-20">
              <button
                type="button"
                aria-label="Drag back and release bow to shoot arrow"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="relative flex h-32 w-32 cursor-grab touch-none items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 active:cursor-grabbing"
              >
                {/* Elastic tension halo while dragging */}
                {isDragging ? (
                  <span
                    aria-hidden="true"
                    style={{ transform: `scale(${0.9 + tension * 0.45})` }}
                    className="pointer-events-none absolute inset-3 rounded-full border border-rose-400/45 bg-blush-200/35 transition-transform"
                  />
                ) : null}

                <svg
                  viewBox="0 0 120 120"
                  style={{ transform: `rotate(${bowAngleDeg}deg)` }}
                  className="h-28 w-28 overflow-visible transition-transform duration-75"
                >
                  {/* Dotted aim guide while pulling */}
                  {isDragging && tension > 0.12 ? (
                    <line
                      x1="112"
                      y1="60"
                      x2={140 + tension * 120}
                      y2="60"
                      stroke="rgba(212, 77, 115, 0.45)"
                      strokeWidth="2"
                      strokeDasharray="4 7"
                      strokeLinecap="round"
                    />
                  ) : null}

                  {/* Bow limb flexing with pull */}
                  <path
                    d={`M ${42 - bowBend * 0.4} ${18 + bowBend} Q ${88 - bowBend * 0.5} 60 ${42 - bowBend * 0.4} ${102 - bowBend}`}
                    fill="none"
                    stroke="#6d3a49"
                    strokeWidth="3.8"
                    strokeLinecap="round"
                  />

                  {/* Elastic bowstring */}
                  <path
                    d={`M ${42 - bowBend * 0.4} ${18 + bowBend} L ${42 - tension * 28} 60 L ${42 - bowBend * 0.4} ${102 - bowBend}`}
                    fill="none"
                    stroke="#b57a8c"
                    strokeWidth="1.6"
                  />

                  {/* Arrow */}
                  <motion.g
                    animate={
                      phase === "flight" || phase === "impact"
                        ? { x: 440, y: 0, opacity: [1, 1, 0] }
                        : { x: -tension * 26, y: 0, opacity: 1 }
                    }
                    transition={
                      phase === "flight" || phase === "impact"
                        ? { duration: 0.45, ease: [0.22, 1, 0.36, 1] }
                        : { duration: 0.04 }
                    }
                  >
                    <line
                      x1="34"
                      y1="60"
                      x2="96"
                      y2="60"
                      stroke="#5a2e3c"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <polygon points="96,55 110,60 96,65" fill="#d44d73" />
                    <path
                      d="M34 60 L25 54 M34 60 L25 66"
                      stroke="#e07a9a"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </motion.g>
                </svg>
              </button>
            </div>

            <motion.p
              animate={{ opacity: phase === "aim" ? 0.8 : 0 }}
              className="absolute bottom-7 text-[11px] font-medium tracking-[0.24em] uppercase text-ink-500"
            >
              {isDragging ? "Release to shoot" : "Drag the bow & release"}
            </motion.p>
          </motion.div>
        )}

        {/* STAGE 2: Growing Heart-Canopy Blossom Tree */}
        {phase === "tree" && (
          <motion.div
            key="intro-tree"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="flex min-h-dvh w-full flex-col items-center justify-center px-6 text-center"
          >
            <svg
              viewBox="0 0 320 300"
              className="h-72 w-72 overflow-visible sm:h-88 sm:w-88"
            >
              <motion.path
                d="M160 288 C160 238, 158 195, 160 142"
                fill="none"
                stroke="#5c3a44"
                strokeWidth="7"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.75, ease: "easeOut" }}
              />
              {[
                "M160 198 C135 178, 114 155, 96 125",
                "M160 185 C185 166, 206 146, 224 118",
                "M160 162 C142 135, 132 108, 128 84",
                "M160 158 C178 132, 188 106, 194 82",
              ].map((d, idx) => (
                <motion.path
                  key={d}
                  d={d}
                  fill="none"
                  stroke="#6b4450"
                  strokeWidth="4"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{
                    duration: 0.55,
                    delay: 0.35 + idx * 0.08,
                    ease: "easeOut",
                  }}
                />
              ))}

              {CANOPY_HEARTS.map((heart) => (
                <motion.g
                  key={heart.id}
                  style={{ transformOrigin: `${heart.cx}px ${heart.cy}px` }}
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 0.95 }}
                  transition={{
                    type: "spring",
                    stiffness: 220,
                    damping: 16,
                    delay: heart.delay,
                  }}
                >
                  <path
                    d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
                    fill={heart.color}
                    transform={`translate(${heart.cx - heart.size / 2}, ${heart.cy - heart.size / 2}) scale(${heart.size / 24}) rotate(${heart.rotate} 12 12)`}
                  />
                </motion.g>
              ))}
            </svg>

            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 1.25 }}
              className="mt-2 font-script text-3xl text-rose-500 sm:text-4xl"
            >
              A Story Called Us
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
