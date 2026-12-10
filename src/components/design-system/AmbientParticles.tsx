"use client";

import { motion, useReducedMotion } from "framer-motion";

interface FloatingItem {
  id: number;
  kind: "petal" | "heart" | "sparkle";
  left: string;
  top: string;
  size: number;
  duration: number;
  delay: number;
  driftX: number;
  rotate: number;
}

const FLOATING_ITEMS: FloatingItem[] = [
  { id: 1, kind: "petal", left: "7%", top: "14%", size: 14, duration: 11, delay: 0.2, driftX: 18, rotate: 28 },
  { id: 2, kind: "sparkle", left: "15%", top: "68%", size: 8, duration: 7.5, delay: 1.1, driftX: -8, rotate: 0 },
  { id: 3, kind: "heart", left: "22%", top: "28%", size: 12, duration: 10.5, delay: 0.6, driftX: 12, rotate: -14 },
  { id: 4, kind: "petal", left: "34%", top: "82%", size: 13, duration: 12, delay: 2.0, driftX: -16, rotate: -32 },
  { id: 5, kind: "sparkle", left: "46%", top: "18%", size: 7, duration: 8.2, delay: 1.4, driftX: 10, rotate: 0 },
  { id: 6, kind: "heart", left: "58%", top: "74%", size: 11, duration: 9.8, delay: 0.4, driftX: -12, rotate: 16 },
  { id: 7, kind: "petal", left: "69%", top: "24%", size: 15, duration: 11.4, delay: 1.8, driftX: 16, rotate: 24 },
  { id: 8, kind: "sparkle", left: "78%", top: "56%", size: 8, duration: 7.8, delay: 0.9, driftX: -10, rotate: 0 },
  { id: 9, kind: "heart", left: "86%", top: "18%", size: 12, duration: 10.2, delay: 2.3, driftX: -14, rotate: -18 },
  { id: 10, kind: "petal", left: "91%", top: "76%", size: 13, duration: 12.4, delay: 1.2, driftX: -18, rotate: 35 },
  { id: 11, kind: "sparkle", left: "29%", top: "48%", size: 6, duration: 8.6, delay: 2.6, driftX: 8, rotate: 0 },
  { id: 12, kind: "petal", left: "63%", top: "42%", size: 11, duration: 10.8, delay: 0.7, driftX: 14, rotate: -22 },
];

export function AmbientParticles() {
  const prefersReduced = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Soft warm romantic glow orbs */}
      <div className="absolute -top-28 left-1/2 h-[30rem] w-[30rem] -translate-x-1/2 rounded-full bg-blush-200/45 blur-[110px]" />
      <div className="absolute top-1/3 -left-24 h-[24rem] w-[24rem] rounded-full bg-warm-200/50 blur-[110px]" />
      <div className="absolute -bottom-24 -right-20 h-[26rem] w-[26rem] rounded-full bg-blush-200/40 blur-[115px]" />

      {/* Continuously gently floating petals, hearts, and sparkles */}
      {FLOATING_ITEMS.map((item) => (
        <motion.div
          key={item.id}
          initial={{ opacity: 0.25, y: 0, x: 0, rotate: 0 }}
          animate={
            prefersReduced
              ? { opacity: 0.35 }
              : {
                  opacity: [0.22, 0.72, 0.28],
                  y: [-8, -32, -8],
                  x: [0, item.driftX, 0],
                  rotate: [0, item.rotate, 0],
                }
          }
          transition={
            prefersReduced
              ? undefined
              : {
                  duration: item.duration,
                  delay: item.delay,
                  repeat: Infinity,
                  ease: "easeInOut",
                }
          }
          style={{
            left: item.left,
            top: item.top,
          }}
          className="absolute will-change-transform"
        >
          {item.kind === "petal" ? (
            <svg
              width={item.size}
              height={item.size * 1.25}
              viewBox="0 0 20 25"
              fill="none"
            >
              <path
                d="M10 1C15 5 18.5 11.5 16.5 18C14.8 23 10 24 10 24C10 24 5.2 23 3.5 18C1.5 11.5 5 5 10 1Z"
                fill="rgba(243, 173, 197, 0.62)"
              />
            </svg>
          ) : item.kind === "heart" ? (
            <svg
              width={item.size}
              height={item.size}
              viewBox="0 0 24 24"
              fill="rgba(224, 122, 154, 0.55)"
            >
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
          ) : (
            <span
              style={{ width: item.size, height: item.size }}
              className="block rotate-45 rounded-[2px] bg-warm-300/70 shadow-[0_0_10px_rgba(240,185,150,0.75)]"
            />
          )}
        </motion.div>
      ))}

      <div className="soft-vignette absolute inset-0" />
    </div>
  );
}
