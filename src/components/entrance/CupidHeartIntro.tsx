"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import ParticleHeart from "@/components/design-system/ParticleHeart";

type IntroPhase = "aim" | "flight" | "miss" | "impact" | "tree" | "done";

interface Point {
  x: number;
  y: number;
}

interface HeartTarget {
  center: Point;
  radius: number;
}

interface Shot {
  from: Point;
  to: Point;
  angleDeg: number;
  hit: boolean;
  missPoint: Point | null;
}

const MAX_PULL = 72;
const MIN_PULL = 26;
const HIT_RADIUS_RATIO = 0.8;
const ARROW_LENGTH = 84;

function normalize(vector: Point): Point {
  const length = Math.hypot(vector.x, vector.y) || 1;
  return { x: vector.x / length, y: vector.y / length };
}

/**
 * Keep a new angle within half a turn of the last one. This stops the bow
 * from spinning the long way when the aim crosses the -180/180 seam.
 */
function unwrapNear(reference: number, angle: number): number {
  const delta = (((angle - reference + 540) % 360) + 360) % 360 - 180;
  return reference + delta;
}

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

const subscribeNothing = () => () => {};

/** True only after hydration, so the first client render matches the server. */
function useHydratedReducedMotion() {
  const prefersReduced = useReducedMotion();
  const hydrated = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
  return hydrated && (prefersReduced ?? false);
}

export function CupidHeartIntro({ onComplete }: CupidHeartIntroProps) {
  const prefersReduced = useHydratedReducedMotion();
  const [phase, setPhase] = useState<IntroPhase>("aim");
  const [pull, setPull] = useState<Point>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [shot, setShot] = useState<Shot | null>(null);
  const [baseAimDeg, setBaseAimDeg] = useState(-42);
  const [aimDeg, setAimDeg] = useState<number | null>(null);

  const bowSvgRef = useRef<SVGSVGElement>(null);
  const heartRef = useRef<HTMLDivElement>(null);
  const dragStartRef = useRef<Point | null>(null);
  const pullRef = useRef<Point>({ x: 0, y: 0 });
  const draggingRef = useRef(false);

  /**
   * Read the arrow muzzle and the bow's pointing direction in screen pixels.
   * getScreenCTM() includes the CSS rotation and the SVG viewBox scaling, so
   * the aim and the heart rect share one coordinate space.
   */
  const readAim = useCallback((tension: number) => {
    const svg = bowSvgRef.current;
    if (!svg) return null;

    const ctm = svg.getScreenCTM();
    if (!ctm) return null;

    const toScreen = (x: number, y: number): Point => {
      const point = new DOMPoint(x, y).matrixTransform(ctm);
      return { x: point.x, y: point.y };
    };

    const muzzle = toScreen(110 - tension * 26, 60);
    const base = toScreen(96 - tension * 26, 60);

    return {
      muzzle,
      direction: normalize({ x: muzzle.x - base.x, y: muzzle.y - base.y }),
    };
  }, []);

  const readHeartTarget = useCallback((): HeartTarget | null => {
    const element = heartRef.current;
    if (!element) return null;

    const rect = element.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;

    return {
      center: { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 },
      radius: (Math.min(rect.width, rect.height) / 2) * HIT_RADIUS_RATIO,
    };
  }, []);

  /**
   * Ray-versus-circle test in screen pixels. A shot hits only when the heart
   * centre is in front of the muzzle and close to the arrow's path.
   */
  const buildShot = useCallback(
    (muzzle: Point, direction: Point, target: HeartTarget): Shot => {
      const relX = target.center.x - muzzle.x;
      const relY = target.center.y - muzzle.y;
      const along = relX * direction.x + relY * direction.y;
      const across = Math.abs(relX * -direction.y + relY * direction.x);
      const hit = along > 0 && across <= target.radius;
      const travel = hit
        ? Math.max(0, along - ARROW_LENGTH)
        : Math.hypot(window.innerWidth, window.innerHeight) * 1.2;

      return {
        from: muzzle,
        to: {
          x: muzzle.x + direction.x * travel,
          y: muzzle.y + direction.y * travel,
        },
        angleDeg: (Math.atan2(direction.y, direction.x) * 180) / Math.PI,
        hit,
        missPoint: hit
          ? null
          : {
              x: muzzle.x + direction.x * Math.max(0, along),
              y: muzzle.y + direction.y * Math.max(0, along),
            },
      };
    },
    [],
  );

  const endDrag = useCallback(() => {
    draggingRef.current = false;
    dragStartRef.current = null;
    pullRef.current = { x: 0, y: 0 };
    setPull({ x: 0, y: 0 });
    setAimDeg(null);
    setIsDragging(false);
  }, []);

  const cancelDrag = useCallback(() => {
    if (!draggingRef.current) return;
    endDrag();
  }, [endDrag]);

  const releaseBow = useCallback(() => {
    if (!draggingRef.current) return;

    const drag = pullRef.current;
    const distance = Math.hypot(drag.x, drag.y);
    const aim =
      distance >= MIN_PULL ? readAim(Math.min(1, distance / MAX_PULL)) : null;
    const target = aim ? readHeartTarget() : null;

    endDrag();

    // A tap, a tiny pull or a cancelled gesture is not a shot.
    if (phase !== "aim" || !aim || !target) return;

    const nextShot = buildShot(aim.muzzle, aim.direction, target);
    setShot(nextShot);
    setPhase(nextShot.hit ? (prefersReduced ? "tree" : "flight") : "miss");
  }, [buildShot, endDrag, phase, prefersReduced, readAim, readHeartTarget]);

  // Keyboard users aim straight at the heart; the same ray test still runs.
  const shootAtHeart = useCallback(() => {
    if (phase !== "aim") return;

    const aim = readAim(0.8);
    const target = readHeartTarget();
    if (!aim || !target) return;

    const direction = normalize({
      x: target.center.x - aim.muzzle.x,
      y: target.center.y - aim.muzzle.y,
    });
    const nextShot = buildShot(aim.muzzle, direction, target);

    setShot(nextShot);
    setPhase(nextShot.hit ? (prefersReduced ? "tree" : "flight") : "miss");
  }, [buildShot, phase, prefersReduced, readAim, readHeartTarget]);

  useEffect(() => {
    if (phase === "flight") {
      const tImpact = window.setTimeout(() => setPhase("impact"), 560);
      return () => window.clearTimeout(tImpact);
    }
    if (phase === "miss") {
      const tRetry = window.setTimeout(() => {
        setShot(null);
        setPhase("aim");
      }, 1100);
      return () => window.clearTimeout(tRetry);
    }
    if (phase === "impact") {
      const tTree = window.setTimeout(() => setPhase("tree"), 1150);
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

  // Point the idle bow at the heart, and keep it aimed after a resize.
  useEffect(() => {
    if (phase !== "aim") return;

    const measure = () => {
      const svg = bowSvgRef.current;
      const heart = heartRef.current;
      if (!svg || !heart) return;

      const ctm = svg.getScreenCTM();
      if (!ctm) return;

      const svgCenter = new DOMPoint(60, 60).matrixTransform(ctm);
      const rect = heart.getBoundingClientRect();
      const dx = rect.left + rect.width / 2 - svgCenter.x;
      const dy = rect.top + rect.height / 2 - svgCenter.y;

      if (dx === 0 && dy === 0) return;
      setBaseAimDeg((Math.atan2(dy, dx) * 180) / Math.PI);
    };

    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [phase]);

  // Fallback for browsers that drop pointer capture: a release or cancel
  // outside the bow still ends the drag exactly once.
  useEffect(() => {
    if (!isDragging) return;

    const finish = () => releaseBow();
    const cancel = () => cancelDrag();

    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", cancel);
    return () => {
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", cancel);
    };
  }, [cancelDrag, isDragging, releaseBow]);

  const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (phase !== "aim") return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (!event.isPrimary) return;

    event.currentTarget.setPointerCapture(event.pointerId);
    dragStartRef.current = { x: event.clientX, y: event.clientY };
    pullRef.current = { x: 0, y: 0 };
    draggingRef.current = true;
    setPull({ x: 0, y: 0 });
    setIsDragging(true);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current || !dragStartRef.current || phase !== "aim") {
      return;
    }

    const dx = event.clientX - dragStartRef.current.x;
    const dy = event.clientY - dragStartRef.current.y;
    const dist = Math.hypot(dx, dy);
    const scale = dist > MAX_PULL ? MAX_PULL / dist : 1;
    const next = { x: dx * scale, y: dy * scale };

    pullRef.current = next;
    setPull(next);

    if (dist >= 6) {
      // The bow points against the drag. Widen the aim to a full turn and
      // keep it continuous so it never flips at the seam.
      const raw = (Math.atan2(-dy, -dx) * 180) / Math.PI;
      setAimDeg((previous) =>
        unwrapNear(previous ?? baseAimDeg, raw),
      );
    }
  };

  const handlePointerUp = () => {
    releaseBow();
  };

  const handlePointerCancel = () => {
    cancelDrag();
  };

  const handleBowKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    shootAtHeart();
  };

  const pullDist = Math.min(MAX_PULL, Math.hypot(pull.x, pull.y));
  const tension = Math.min(1, pullDist / MAX_PULL);
  // At rest the bow points at the heart; while dragging it points against
  // the pull, across the full turn, with no artificial angle limit.
  const bowAngleDeg = aimDeg ?? baseAimDeg;
  const bowBend = tension * 7;
  const hint = isDragging
    ? pullDist >= MIN_PULL
      ? "Release to shoot"
      : "Pull back a little more"
    : "Pull the bow back and let go.";
  const showsAimingStage =
    phase === "aim" ||
    phase === "flight" ||
    phase === "miss" ||
    phase === "impact";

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
        {showsAimingStage && (
          <motion.div
            key="intro-aim"
            initial={{ opacity: 0 }}
            animate={
              phase === "impact" && !prefersReduced
                ? { opacity: 1, scale: [1, 1.018, 1], y: [0, -3, 0] }
                : { opacity: 1, scale: 1, y: 0 }
            }
            exit={{ opacity: 0 }}
            transition={{ duration: phase === "impact" ? 0.55 : 0.4 }}
            className="relative flex h-dvh w-full max-w-4xl flex-col items-center justify-center px-6"
          >
            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{
                opacity: phase === "aim" ? 0.85 : 0,
                y: phase === "aim" ? 0 : -6,
              }}
              transition={{ duration: 0.35 }}
              className="mb-6 font-display text-xl font-medium tracking-[0.01em] text-ink-700 sm:text-2xl"
            >
              a little something, for you
            </motion.p>

            {/* Glowing Heart Target + Impact Shockwave, Petal Burst & Warm Bloom */}
            <div className="relative mb-12 flex items-center justify-center">
              {phase === "impact" ? (
                <>
                  {/* Warm rose-peach light bloom */}
                  <motion.span
                    aria-hidden="true"
                    initial={{ scale: 0.5, opacity: 0.85 }}
                    animate={{ scale: 5.5, opacity: 0 }}
                    transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
                    className="pointer-events-none absolute h-28 w-28 rounded-full bg-[radial-gradient(circle,rgba(250,208,223,0.78)_0%,rgba(251,224,204,0.4)_52%,transparent_75%)]"
                  />
                  {/* Expanding luminous shockwave ring */}
                  <motion.span
                    aria-hidden="true"
                    initial={{ scale: 0.55, opacity: 0.8 }}
                    animate={{ scale: 6.2, opacity: 0 }}
                    transition={{ duration: 0.9, ease: "easeOut" }}
                    className="pointer-events-none absolute h-24 w-24 rounded-full border-2 border-rose-400/55"
                  />
                  {/* Controlled rose-petal burst */}
                  {[
                    { id: "p1", x: -78, y: -56, rot: -42 },
                    { id: "p2", x: 82, y: -48, rot: 38 },
                    { id: "p3", x: -94, y: 24, rot: -65 },
                    { id: "p4", x: 92, y: 30, rot: 58 },
                    { id: "p5", x: -36, y: -88, rot: -18 },
                    { id: "p6", x: 42, y: 76, rot: 28 },
                  ].map((petal, idx) => (
                    <motion.svg
                      key={petal.id}
                      width="14"
                      height="18"
                      viewBox="0 0 20 25"
                      fill="none"
                      initial={{ x: 0, y: 0, scale: 0.4, opacity: 0.95, rotate: 0 }}
                      animate={{
                        x: petal.x,
                        y: petal.y,
                        scale: 1,
                        opacity: 0,
                        rotate: petal.rot,
                      }}
                      transition={{
                        duration: 0.95,
                        delay: idx * 0.025,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className="pointer-events-none absolute"
                    >
                      <path
                        d="M10 1C15 5 18.5 11.5 16.5 18C14.8 23 10 24 10 24C10 24 5.2 23 3.5 18C1.5 11.5 5 5 10 1Z"
                        fill={idx % 2 === 0 ? "rgba(243, 173, 197, 0.85)" : "rgba(240, 185, 150, 0.8)"}
                      />
                    </motion.svg>
                  ))}
                  {/* Heart burst particles */}
                  {IMPACT_BURST.map((b) => (
                    <motion.svg
                      key={b.id}
                      width={b.size}
                      height={b.size}
                      viewBox="0 0 24 24"
                      fill={b.color}
                      initial={{ x: 0, y: 0, scale: 0.3, opacity: 1 }}
                      animate={{ x: b.x, y: b.y, scale: 1.15, opacity: 0 }}
                      transition={{ duration: 0.88, ease: "easeOut" }}
                      className="pointer-events-none absolute"
                    >
                      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                    </motion.svg>
                  ))}
                </>
              ) : null}

              <motion.div
                aria-hidden="true"
                animate={
                  phase === "impact"
                    ? { scale: [0.84, 1.48, 0], opacity: [1, 1, 0] }
                    : phase === "flight"
                      ? { scale: [1, 0.94, 1.1] }
                      : isDragging
                        ? { scale: 1 + tension * 0.16 }
                        : prefersReduced
                          ? { scale: 1 }
                          : { scale: [1, 1.07, 1] }
                }
                transition={
                  phase === "impact"
                    ? { duration: 0.62, times: [0, 0.28, 1], ease: [0.22, 1, 0.36, 1] }
                    : phase === "flight"
                      ? { duration: 0.52, times: [0, 0.55, 1], ease: "easeInOut" }
                      : isDragging
                        ? { duration: 0.08 }
                        : { duration: 2.5, repeat: Infinity, ease: "easeInOut" }
                }
                className="relative rounded-full p-3"
              >
                <span
                  aria-hidden="true"
                  style={{ opacity: 0.3 + tension * 0.45 }}
                  className="pointer-events-none absolute inset-0 rounded-full bg-rose-400 blur-2xl transition-opacity"
                />
                <div
                  ref={heartRef}
                  className="relative h-24 w-24 drop-shadow-[0_14px_26px_rgba(196,84,120,0.4)] sm:h-28 sm:w-28"
                >
                  <ParticleHeart />
                </div>
              </motion.div>
            </div>

            {/* Interactive Bow & Arrow with Tension Ring & Dotted Aim Line */}
            <div className="absolute bottom-14 left-6 sm:bottom-16 sm:left-20">
              <button
                type="button"
                aria-label="Pull the bow back and let go to shoot the arrow"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerCancel}
                onLostPointerCapture={handlePointerCancel}
                onKeyDown={handleBowKeyDown}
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
                  ref={bowSvgRef}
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
                    animate={{
                      x: -tension * 26,
                      y: 0,
                      opacity: phase === "aim" ? 1 : 0,
                    }}
                    transition={{ duration: 0.08 }}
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

            {/* Flying arrow, drawn in screen pixels so it matches the aim ray */}
            {shot && phase !== "aim" ? (
              <motion.div
                aria-hidden="true"
                initial={{ x: shot.from.x, y: shot.from.y }}
                animate={{ x: shot.to.x, y: shot.to.y }}
                transition={{
                  duration: shot.hit ? 0.54 : 0.6,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="pointer-events-none fixed left-0 top-0 z-40"
              >
                <div
                  className="origin-left"
                  style={{
                    transform: `translateY(-50%) rotate(${shot.angleDeg}deg)`,
                  }}
                >
                  <svg
                    width={ARROW_LENGTH}
                    height="14"
                    viewBox="0 0 46 14"
                    fill="none"
                  >
                    <line
                      x1="2"
                      y1="7"
                      x2="34"
                      y2="7"
                      stroke="#5a2e3c"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <polygon points="34,2.5 44,7 34,11.5" fill="#d44d73" />
                    <path
                      d="M2 7 L8 2 M2 7 L8 12"
                      stroke="#e07a9a"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </motion.div>
            ) : null}

            {/* Quiet puff at the arrow's closest point on a miss */}
            {shot && shot.missPoint && phase === "miss" && !prefersReduced ? (
              <motion.span
                aria-hidden="true"
                initial={{ opacity: 0.5, scale: 0.3 }}
                animate={{ opacity: 0, scale: 2.4 }}
                transition={{ duration: 0.75, ease: "easeOut" }}
                style={{
                  left: shot.missPoint.x,
                  top: shot.missPoint.y,
                  marginLeft: -20,
                  marginTop: -20,
                }}
                className="pointer-events-none fixed z-30 h-10 w-10 rounded-full border border-rose-400/50"
              />
            ) : null}

            <motion.p
              aria-live="polite"
              animate={{ opacity: phase === "miss" ? 0.9 : 0 }}
              className="absolute bottom-20 text-xs tracking-[0.12em] text-rose-500"
            >
              So close — try again.
            </motion.p>

            <motion.p
              animate={{ opacity: phase === "aim" ? 0.8 : 0 }}
              className="absolute bottom-7 text-[11px] font-medium tracking-[0.24em] uppercase text-ink-500"
            >
              {phase === "miss" ? "So close — try again." : hint}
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
              className="mt-2 font-display text-[2rem] font-semibold leading-tight tracking-[0.04em] text-rose-500 sm:text-5xl"
            >
              A Story Called Us
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
