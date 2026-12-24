"use client";

import type { CSSProperties } from "react";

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
  desktopOnly?: boolean;
}

const HEART_FILLS: Record<HeartTone, string> = {
  blush: "rgba(249, 200, 217, 0.85)",
  rose: "rgba(212, 122, 149, 0.72)",
  peach: "rgba(245, 198, 170, 0.82)",
};

const GARDEN_HEARTS: GardenHeartSpec[] = [
  // Gentle upward drifting meadow hearts (8 visible on mobile, 12 on desktop)
  { id: 1, leftPct: 12, topPct: 12, size: 11, tone: "blush", peakOpacity: 0.52, duration: 12, delay: 0.3, driftX: 10, riseY: -44, rotate: -10 },
  { id: 2, leftPct: 84, topPct: 18, size: 13, tone: "peach", peakOpacity: 0.48, duration: 14, delay: 1.4, driftX: -12, riseY: -50, rotate: 12, desktopOnly: true },
  { id: 3, leftPct: 36, topPct: 24, size: 10, tone: "rose", peakOpacity: 0.44, duration: 11, delay: 2.1, driftX: 8, riseY: -40, rotate: -8 },
  { id: 4, leftPct: 68, topPct: 36, size: 14, tone: "blush", peakOpacity: 0.52, duration: 15, delay: 0.8, driftX: -10, riseY: -54, rotate: 14, desktopOnly: true },
  { id: 5, leftPct: 18, topPct: 48, size: 12, tone: "peach", peakOpacity: 0.46, duration: 13, delay: 1.9, driftX: 12, riseY: -46, rotate: -12 },
  { id: 6, leftPct: 86, topPct: 58, size: 11, tone: "rose", peakOpacity: 0.45, duration: 12.5, delay: 0.5, driftX: -9, riseY: -42, rotate: 10 },
  { id: 7, leftPct: 38, topPct: 68, size: 14, tone: "blush", peakOpacity: 0.5, duration: 16, delay: 2.5, driftX: 10, riseY: -54, rotate: -14, desktopOnly: true },
  { id: 8, leftPct: 82, topPct: 84, size: 12, tone: "blush", peakOpacity: 0.5, duration: 13.5, delay: 1.7, driftX: -10, riseY: -44, rotate: 12 },

  // Subtle radial-glow hearts near garden landmarks
  { id: 9, leftPct: 29, topPct: 8, size: 14, tone: "rose", peakOpacity: 0.56, duration: 13, delay: 0.6, driftX: 7, riseY: -34, rotate: 8, glow: true },
  { id: 10, leftPct: 50, topPct: 27, size: 14, tone: "blush", peakOpacity: 0.58, duration: 14, delay: 1.8, driftX: -8, riseY: -36, rotate: -10, glow: true, desktopOnly: true },
  { id: 11, leftPct: 74, topPct: 47, size: 13, tone: "peach", peakOpacity: 0.54, duration: 12.5, delay: 1.2, driftX: 8, riseY: -32, rotate: 10, glow: true },
  { id: 12, leftPct: 54, topPct: 74, size: 14, tone: "rose", peakOpacity: 0.56, duration: 15, delay: 2.2, driftX: -7, riseY: -38, rotate: -8, glow: true },
];

export function GardenFloatingHearts() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
    >
      {GARDEN_HEARTS.map((heart) => {
        const heartStyle = {
          left: `${heart.leftPct}%`,
          top: `${heart.topPct}%`,
          "--heart-duration": `${heart.duration}s`,
          "--heart-delay": `${heart.delay}s`,
          "--heart-drift": `${heart.driftX}px`,
          "--heart-rise": `${heart.riseY}px`,
          "--heart-rot": `${heart.rotate}deg`,
          "--heart-peak": heart.peakOpacity,
        } as CSSProperties;

        return (
          <div
            key={heart.id}
            style={heartStyle}
            className={`heart-rise absolute ${
              heart.desktopOnly ? "hidden md:block" : ""
            }`}
          >
            {heart.glow ? (
              <span
                aria-hidden="true"
                className="absolute -inset-2.5 rounded-full bg-[radial-gradient(circle,rgba(250,208,223,0.65)_0%,transparent_72%)]"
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
          </div>
        );
      })}
    </div>
  );
}
