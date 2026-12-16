"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

type SkyPhase = "enter" | "hold" | "exit";
type CloudSide = "left" | "right";
type PuffTone = "light" | "blush" | "warm";

interface CloudPuff {
  /** Puff centre as a percentage of the cloud bank's width (left bank). */
  x: number;
  /** Puff centre as a percentage of the viewport height. */
  y: number;
  /** Puff width. Uses clamp() so it scales with the viewport. */
  width: string;
  /** Puff height. Uses clamp() so it scales with the viewport. */
  height: string;
  tone: PuffTone;
  z: number;
}

const EASE_ENTER: [number, number, number, number] = [0.22, 1, 0.36, 1];
const EASE_SPLIT: [number, number, number, number] = [0.55, 0.02, 0.24, 1];

const SKY_GRADIENT =
  "linear-gradient(155deg, #fffaf6 0%, #fde8e4 52%, #fad6db 100%)";

const BANK_WIDTH = "clamp(300px, 58vw, 900px)";

// Layer order: wide body clouds first, then silhouette bumps on the inner
// edge, then bright highlight puffs on top. Coordinates are mirrored for the
// right bank so both sides read as one continuous sky of clouds.
const BANK_PUFFS: CloudPuff[] = [
  // Outer and body clouds (cover the whole bank, corners included)
  { x: 16, y: 4, width: "clamp(220px, 44vw, 600px)", height: "clamp(170px, 30vh, 420px)", tone: "light", z: 1 },
  { x: 14, y: 30, width: "clamp(240px, 46vw, 640px)", height: "clamp(190px, 34vh, 460px)", tone: "blush", z: 1 },
  { x: 12, y: 58, width: "clamp(240px, 46vw, 640px)", height: "clamp(190px, 34vh, 460px)", tone: "light", z: 1 },
  { x: 18, y: 88, width: "clamp(220px, 44vw, 600px)", height: "clamp(180px, 32vh, 440px)", tone: "warm", z: 1 },
  { x: 46, y: 14, width: "clamp(220px, 40vw, 560px)", height: "clamp(180px, 32vh, 420px)", tone: "blush", z: 1 },
  { x: 50, y: 44, width: "clamp(240px, 42vw, 600px)", height: "clamp(190px, 34vh, 460px)", tone: "light", z: 1 },
  { x: 46, y: 74, width: "clamp(220px, 40vw, 560px)", height: "clamp(180px, 32vh, 420px)", tone: "blush", z: 1 },
  { x: 68, y: 0, width: "clamp(220px, 40vw, 560px)", height: "clamp(160px, 28vh, 380px)", tone: "blush", z: 1 },
  { x: 68, y: 100, width: "clamp(220px, 42vw, 600px)", height: "clamp(170px, 30vh, 400px)", tone: "warm", z: 1 },

  // Bumpy silhouette along the inner (centre-screen) edge
  { x: 86, y: 8, width: "clamp(200px, 40vw, 560px)", height: "clamp(180px, 34vh, 440px)", tone: "blush", z: 2 },
  { x: 92, y: 33, width: "clamp(220px, 44vw, 620px)", height: "clamp(200px, 38vh, 480px)", tone: "blush", z: 2 },
  { x: 94, y: 62, width: "clamp(220px, 44vw, 620px)", height: "clamp(200px, 38vh, 480px)", tone: "blush", z: 2 },
  { x: 88, y: 88, width: "clamp(200px, 40vw, 560px)", height: "clamp(190px, 36vh, 460px)", tone: "blush", z: 2 },
  { x: 98, y: 20, width: "clamp(140px, 22vw, 300px)", height: "clamp(130px, 22vh, 280px)", tone: "light", z: 3 },
  { x: 101, y: 48, width: "clamp(130px, 20vw, 280px)", height: "clamp(120px, 20vh, 260px)", tone: "light", z: 3 },
  { x: 97, y: 76, width: "clamp(140px, 22vw, 300px)", height: "clamp(130px, 22vh, 280px)", tone: "light", z: 3 },

  // Soft highlights on top for depth
  { x: 34, y: 20, width: "clamp(170px, 30vw, 420px)", height: "clamp(130px, 22vh, 300px)", tone: "light", z: 3 },
  { x: 32, y: 50, width: "clamp(180px, 32vw, 440px)", height: "clamp(140px, 24vh, 320px)", tone: "light", z: 3 },
  { x: 36, y: 78, width: "clamp(170px, 30vw, 420px)", height: "clamp(130px, 22vh, 300px)", tone: "light", z: 3 },
  { x: 62, y: 26, width: "clamp(160px, 28vw, 380px)", height: "clamp(120px, 20vh, 280px)", tone: "light", z: 3 },
  { x: 64, y: 56, width: "clamp(170px, 30vw, 400px)", height: "clamp(130px, 22vh, 300px)", tone: "light", z: 3 },
  { x: 60, y: 82, width: "clamp(160px, 28vw, 380px)", height: "clamp(120px, 20vh, 280px)", tone: "light", z: 3 },
];

const PUFF_GRADIENTS: Record<PuffTone, string> = {
  light:
    "radial-gradient(ellipse at 50% 30%, #ffffff 0%, #fff8f6 38%, #fdebed 72%, #f8d8e1 100%)",
  blush:
    "radial-gradient(ellipse at 50% 32%, #fffbfa 0%, #fdf1f2 40%, #f9dde5 76%, #f3c9d8 100%)",
  warm:
    "radial-gradient(ellipse at 50% 34%, #fffbf6 0%, #fdeee4 42%, #fad9cd 78%, #f3c6b8 100%)",
};

function CloudBank({
  side,
  phase,
  duration,
  reduce,
}: {
  side: CloudSide;
  phase: SkyPhase;
  duration: number;
  reduce: boolean;
}) {
  const isLeft = side === "left";
  const offscreenX = isLeft ? "-155%" : "155%";
  const exitX = isLeft ? "-150%" : "150%";
  const startY = isLeft ? "-3%" : "3%";
  const exitY = isLeft ? "-4%" : "4%";

  const animate =
    phase === "enter" || phase === "hold"
      ? { x: "0%", y: "0%", scale: 1 }
      : { x: exitX, y: exitY, scale: 1.03 };

  const transition =
    phase === "enter"
      ? { duration, ease: EASE_ENTER }
      : phase === "exit"
        ? { duration, ease: EASE_SPLIT }
        : { duration: 0 };

  return (
    <motion.div
      initial={{ x: reduce ? "0%" : offscreenX, y: reduce ? "0%" : startY, scale: 1 }}
      animate={animate}
      transition={transition}
      className="absolute top-0 h-full will-change-transform"
      style={{
        width: BANK_WIDTH,
        [isLeft ? "left" : "right"]: 0,
      }}
    >
      {/* Opaque bank base: spans the full height and reaches past the centre
          line at every height, so the screen has no gaps or bare corners. */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          borderRadius: isLeft
            ? "0 13% 13% 0 / 0 50% 50% 0"
            : "13% 0 0 13% / 50% 0 0 50%",
          background: isLeft
            ? "radial-gradient(90% 55% at 18% 12%, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0) 60%), radial-gradient(80% 50% at 12% 88%, rgba(255,244,238,0.9) 0%, rgba(255,244,238,0) 62%), linear-gradient(100deg, #fffaf7 0%, #ffeff0 28%, #fbdfe6 55%, #f6cbd8 78%, #efb9cd 100%)"
            : "radial-gradient(90% 55% at 82% 12%, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0) 60%), radial-gradient(80% 50% at 88% 88%, rgba(255,244,238,0.9) 0%, rgba(255,244,238,0) 62%), linear-gradient(260deg, #fffaf7 0%, #ffeff0 28%, #fbdfe6 55%, #f6cbd8 78%, #efb9cd 100%)",
          boxShadow: isLeft
            ? "inset -18px 0 40px rgba(255,255,255,0.55), inset 18px 0 60px rgba(224,122,154,0.08), inset 0 -40px 80px rgba(224,122,154,0.12), 18px 0 46px rgba(224,122,154,0.16)"
            : "inset 18px 0 40px rgba(255,255,255,0.55), inset -18px 0 60px rgba(224,122,154,0.08), inset 0 -40px 80px rgba(224,122,154,0.12), -18px 0 46px rgba(224,122,154,0.16)",
        }}
      />

      {/* One blurred layer lets the opaque puffs melt into soft cloud masses
          instead of reading as separate circles. */}
      <span
        aria-hidden="true"
        className="absolute inset-0"
        style={{ filter: "blur(clamp(8px, 1vw, 16px))" }}
      >
        {BANK_PUFFS.map((puff, index) => (
          <span
            key={index}
            aria-hidden="true"
            className="absolute rounded-[50%]"
            style={{
              left: `${isLeft ? puff.x : 100 - puff.x}%`,
              top: `${puff.y}%`,
              width: puff.width,
              height: puff.height,
              zIndex: puff.z,
              background: PUFF_GRADIENTS[puff.tone],
              transform: "translate(-50%, -50%)",
            }}
          />
        ))}
      </span>
    </motion.div>
  );
}

export function EnchantedSky({
  onCovered,
  onFinished,
}: {
  onCovered: () => void;
  onFinished: () => void;
}) {
  const prefersReduced = Boolean(useReducedMotion());
  const [phase, setPhase] = useState<SkyPhase>("enter");
  const callbacksRef = useRef({ onCovered, onFinished });

  useEffect(() => {
    callbacksRef.current = { onCovered, onFinished };
  }, [onCovered, onFinished]);

  useEffect(() => {
    const enterMs = prefersReduced ? 120 : 640;
    const holdMs = prefersReduced ? 120 : 300;
    const exitMs = prefersReduced ? 220 : 740;

    const tCovered = window.setTimeout(() => {
      setPhase("hold");
      callbacksRef.current.onCovered();
    }, enterMs + 20);

    const tExit = window.setTimeout(() => {
      setPhase("exit");
    }, enterMs + holdMs);

    // Wait until the exit animation has fully cleared both screen edges.
    const tFinished = window.setTimeout(() => {
      callbacksRef.current.onFinished();
    }, enterMs + holdMs + exitMs + 40);

    return () => {
      window.clearTimeout(tCovered);
      window.clearTimeout(tExit);
      window.clearTimeout(tFinished);
    };
  }, [prefersReduced]);

  const enterSeconds = prefersReduced ? 0.12 : 0.64;
  const exitSeconds = prefersReduced ? 0.22 : 0.74;

  return (
    <motion.div
      aria-hidden="true"
      data-cloud-phase={phase}
      className="pointer-events-none fixed inset-0 z-[60] overflow-hidden"
    >
      <span
        aria-hidden="true"
        className="absolute inset-0"
        style={{ background: SKY_GRADIENT }}
      />

      {/* Soft ambient glow behind the banks so the sky feels lit. */}
      <span
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(60% 45% at 50% 38%, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 70%)",
        }}
      />

      <CloudBank
        side="left"
        phase={phase}
        duration={phase === "enter" ? enterSeconds : exitSeconds}
        reduce={prefersReduced}
      />
      <CloudBank
        side="right"
        phase={phase}
        duration={phase === "enter" ? enterSeconds : exitSeconds}
        reduce={prefersReduced}
      />
    </motion.div>
  );
}
