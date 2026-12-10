"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

export interface BurstInstance {
  id: number;
  x?: number;
  y?: number;
}

const BURST_SPECS = [
  { angle: -70, dist: 56, scale: 0.95, delay: 0 },
  { angle: -38, dist: 68, scale: 1.1, delay: 0.03 },
  { angle: -10, dist: 76, scale: 0.85, delay: 0.05 },
  { angle: 16, dist: 72, scale: 1.05, delay: 0.02 },
  { angle: 44, dist: 64, scale: 0.9, delay: 0.06 },
  { angle: 74, dist: 52, scale: 0.8, delay: 0.04 },
];

export function HeartBurst({ bursts }: { bursts: BurstInstance[] }) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-visible"
    >
      <AnimatePresence>
        {bursts.map((burst) => (
          <div
            key={burst.id}
            style={{
              left: burst.x !== undefined ? `${burst.x}%` : "50%",
              top: burst.y !== undefined ? `${burst.y}%` : "50%",
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2"
          >
            {BURST_SPECS.map((spec, idx) => {
              const rad = ((spec.angle - 90) * Math.PI) / 180;
              const targetX = Math.cos(rad) * spec.dist;
              const targetY = Math.sin(rad) * spec.dist;

              return (
                <motion.svg
                  key={idx}
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill={idx % 2 === 0 ? "#e07a9a" : "#f0b996"}
                  initial={{ opacity: 0.95, x: 0, y: 0, scale: 0.3 }}
                  animate={{
                    opacity: 0,
                    x: targetX,
                    y: targetY,
                    scale: spec.scale,
                  }}
                  exit={{ opacity: 0 }}
                  transition={{
                    duration: 0.85,
                    delay: spec.delay,
                    ease: "easeOut",
                  }}
                  className="absolute -left-1.5 -top-1.5"
                >
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </motion.svg>
              );
            })}
          </div>
        ))}
      </AnimatePresence>
    </div>
  );
}
