"use client";

import { motion, useReducedMotion } from "framer-motion";

type HeartTone = "blush" | "rose" | "peach";

interface GardenHeartSpec {
  id: number;
  leftPct: number;
  topPct: number;
  size: number;
  tone: HeartTone;
  peakOpacity: number;
  duration: number;
  delay: number;
  driftX: number;
  riseY: number;
  rotate: number;
  glow?: boolean;
}

const HEART_FILLS: Record<HeartTone, string> = {
  blush: "rgba(249, 200, 217, 0.85)",
  rose: "rgba(212, 122, 149, 0.72)",
  peach: "rgba(245, 198, 170, 0.82)",
};

const GARDEN_HEARTS: GardenHeartSpec[] = [
  // Gentle upward drifting meadow hearts
  { id: 1, leftPct: 12, topPct: 12, size: 11, tone: "blush", peakOpacity: 0.55, duration: 12, delay: 0.3, driftX: 10, riseY: -46, rotate: -10 },
  { id: 2, leftPct: 84, topPct: 18, size: 13, tone: "peach", peakOpacity: 0.5, duration: 14, delay: 1.4, driftX: -12, riseY: -52, rotate: 12 },
  { id: 3, leftPct: 36, topPct: 24, size: 10, tone: "rose", peakOpacity: 0.45, duration: 11, delay: 2.1, driftX: 8, riseY: -40, rotate: -8 },
  { id: 4, leftPct: 68, topPct: 35, size: 14, tone: "blush", peakOpacity: 0.55, duration: 15, delay: 0.8, driftX: -10, riseY: -56, rotate: 14 },
  { id: 5, leftPct: 18, topPct: 44, size: 12, tone: "peach", peakOpacity: 0.48, duration: 13, delay: 1.9, driftX: 12, riseY: -48, rotate: -12 },
  { id: 6, leftPct: 86, topPct: 52, size: 11, tone: "rose", peakOpacity: 0.46, duration: 12.5, delay: 0.5, driftX: -9, riseY: -44, rotate: 10 },
  { id: 7, leftPct: 38, topPct: 62, size: 15, tone: "blush", peakOpacity: 0.52, duration: 16, delay: 2.5, driftX: 10, riseY: -58, rotate: -14 },
  { id: 8, leftPct: 64, topPct: 71, size: 10, tone: "peach", peakOpacity: 0.5, duration: 11.5, delay: 1.1, driftX: -8, riseY: -42, rotate: 8 },
  { id: 9, leftPct: 15, topPct: 79, size: 13, tone: "rose", peakOpacity: 0.48, duration: 14.5, delay: 0.4, driftX: 11, riseY: -50, rotate: -10 },
  { id: 10, leftPct: 82, topPct: 86, size: 12, tone: "blush", peakOpacity: 0.54, duration: 13.5, delay: 1.7, driftX: -10, riseY: -46, rotate: 12 },
  { id: 11, leftPct: 44, topPct: 91, size: 11, tone: "peach", peakOpacity: 0.48, duration: 12, delay: 2.8, driftX: 9, riseY: -42, rotate: -8 },
  { id: 12, leftPct: 28, topPct: 95, size: 13, tone: "rose", peakOpacity: 0.45, duration: 15, delay: 0.9, driftX: -11, riseY: -52, rotate: 10 },

  // Occasional subtle glowing hearts near garden landmarks
  { id: 13, leftPct: 29, topPct: 8, size: 14, tone: "rose", peakOpacity: 0.6, duration: 13, delay: 0.6, driftX: 7, riseY: -34, rotate: 8, glow: true },
  { id: 14, leftPct: 50, topPct: 27, size: 15, tone: "blush", peakOpacity: 0.62, duration: 14, delay: 1.8, driftX: -8, riseY: -36, rotate: -10, glow: true },
  { id: 15, leftPct: 74, topPct: 47, size: 13, tone: "peach", peakOpacity: 0.58, duration: 12.5, delay: 1.2, driftX: 8, riseY: -32, rotate: 10, glow: true },
  { id: 16, leftPct: 54, topPct: 68, size: 15, tone: "rose", peakOpacity: 0.6, duration: 15, delay: 2.2, driftX: -7, riseY: -38, rotate: -8, glow: true },
  { id: 17, leftPct: 73, topPct: 94, size: 14, tone: "blush", peakOpacity: 0.64, duration: 13.5, delay: 0.7, driftX: 6, riseY: -34, rotate: 9, glow: true },
];

export function GardenFloatingHearts() {
  const prefersReduced = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
    >
      {GARDEN_HEARTS.map((heart) => (
        <motion.div
          key={heart.id}
          style={{
            left: `${heart.leftPct}%`,
            top: `${heart.topPct}%`,
          }}
          initial={{ opacity: prefersReduced ? 0.3 : 0, y: 0, x: 0, rotate: 0 }}
          animate={
            prefersReduced
              ? { opacity: 0.3 }
              : {
                  opacity: [0, heart.peakOpacity, heart.peakOpacity * 0.75, 0],
                  y: [0, heart.riseY * 0.5, heart.riseY],
                  x: [0, heart.driftX, heart.driftX * 0.4],
                  rotate: [0, heart.rotate, -heart.rotate * 0.5],
                }
          }
          transition={
            prefersReduced
              ? undefined
              : {
                  duration: heart.duration,
                  delay: heart.delay,
                  repeat: Infinity,
                  ease: "easeInOut",
                }
          }
          className="absolute -translate-x-1/2 -translate-y-1/2 will-change-transform"
        >
          {heart.glow ? (
            <span
              aria-hidden="true"
              className="absolute -inset-2 rounded-full bg-blush-200/55 blur-sm"
            />
          ) : null}
          <svg
            width={heart.size}
            height={heart.size}
            viewBox="0 0 24 24"
            fill={HEART_FILLS[heart.tone]}
            className="relative block"
          >
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </svg>
        </motion.div>
      ))}
    </div>
  );
}
