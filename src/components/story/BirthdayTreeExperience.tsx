"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

const COLORS = [
  "#e07a9a",
  "#f3adc5",
  "#f0b996",
  "#c45478",
  "#fad0df",
  "#fbe0cc",
  "#9f3b5c",
];

const LEAVES = Array.from({ length: 62 }, (_, i) => {
  const t = (i / 62) * Math.PI * 2;
  const scale = 0.55 + ((i * 19) % 45) / 100;

  const hx = 16 * Math.pow(Math.sin(t), 3);
  const hy =
    13 * Math.cos(t) -
    5 * Math.cos(2 * t) -
    2 * Math.cos(3 * t) -
    Math.cos(4 * t);

  return {
    id: i,
    x: 160 + hx * scale * 2.3,
    y: 105 - hy * scale * 2.1,
    color: COLORS[i % COLORS.length],
    delay: i * 0.035,
  };
});

const HEART_PATH =
  "M0 4 C-12 -5 -9 -16 0 -10 C9 -16 12 -5 0 4Z";

export default function BirthdayTreeExperience() {
  const reducedMotion = useReducedMotion();
  const [showMessage, setShowMessage] = useState(Boolean(reducedMotion));
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (reducedMotion) {
      return;
    }

    const timer = window.setTimeout(() => {
      setShowMessage(true);
    }, 4700);

    return () => window.clearTimeout(timer);
  }, [run, reducedMotion]);

  return (
    <section className="relative flex min-h-[75vh] flex-col items-center justify-center overflow-hidden rounded-3xl border border-rose-400/15 bg-gradient-to-b from-cream-50 via-blush-100/75 to-blush-200/70 px-4 py-12 text-center shadow-[0_24px_55px_-22px_rgba(159,59,92,0.14)]">
      <motion.h2
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-4 font-display text-3xl font-medium text-rose-600 sm:text-4xl"
      >
        A tree of love
      </motion.h2>

      <div className="relative w-full max-w-[380px]">
        <svg
          key={run}
          viewBox="0 0 320 300"
          className="h-auto w-full overflow-visible"
          role="img"
          aria-label="A tree growing with a heart-shaped canopy"
        >
          <defs>
            <filter id="treeGlow">
              <feGaussianBlur stdDeviation="3" />
            </filter>
          </defs>

          {/* Soft glow */}
          <ellipse
            cx="160"
            cy="110"
            rx="95"
            ry="90"
            fill="var(--blush-300)"
            opacity="0.16"
            filter="url(#treeGlow)"
          />

          {/* Tree trunk */}
          <motion.path
            d="M160 270 C155 225 166 190 160 140"
            fill="none"
            stroke="var(--ink-700)"
            strokeWidth="8"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{
              duration: reducedMotion ? 0 : 1.7,
              ease: "easeOut",
            }}
          />

          {/* Branches */}
          {[
            "M160 205 Q120 180 105 145",
            "M160 185 Q200 155 215 125",
            "M160 160 Q130 130 125 105",
            "M160 150 Q185 125 190 95",
          ].map((path, i) => (
            <motion.path
              key={i}
              d={path}
              fill="none"
              stroke="var(--ink-500)"
              strokeWidth="4"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{
                duration: reducedMotion ? 0 : 1.3,
                delay: reducedMotion ? 0 : 0.6 + i * 0.2,
              }}
            />
          ))}

          {/* Heart-shaped leaves */}
          {LEAVES.map((leaf) => (
            <motion.path
              key={leaf.id}
              d={HEART_PATH}
              fill={leaf.color}
              initial={{
                x: 160,
                y: 140,
                scale: 0,
                opacity: 0,
              }}
              animate={{
                x: leaf.x,
                y: leaf.y,
                scale: [0, 1.15, 0.9],
                opacity: 1,
              }}
              transition={
                reducedMotion
                  ? { duration: 0 }
                  : {
                      duration: 0.65,
                      delay: 1.5 + leaf.delay,
                      ease: "backOut",
                    }
              }
            />
          ))}
        </svg>
      </div>

      {/* Birthday message */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{
          opacity: showMessage ? 1 : 0,
          y: showMessage ? 0 : 20,
        }}
        transition={{ duration: 0.8 }}
        className="mt-3"
        aria-live="polite"
      >
        <h3 className="font-display text-3xl font-medium text-rose-500">
          Happy Birthday, My Love!
        </h3>

        <p className="mx-auto mt-3 max-w-sm text-sm leading-7 text-ink-700">
          Just like this tree, my love for you keeps growing, blooming and
          becoming more beautiful every day.
        </p>
      </motion.div>

      <div className="mt-7 flex gap-3">
        <button
          type="button"
          onClick={() => {
            if (reducedMotion) {
              setShowMessage(true);
            } else {
              setShowMessage(false);
              setRun((value) => value + 1);
            }
          }}
          className="min-h-[44px] cursor-pointer rounded-full border border-rose-400/35 bg-cream-50/85 px-6 py-2.5 text-sm font-medium text-rose-600 transition hover:border-rose-400/60 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
        >
          Replay <span aria-hidden="true">↻</span>
        </button>

        <button
          type="button"
          onClick={() => setShowMessage(true)}
          className="min-h-[44px] cursor-pointer rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-6 py-2.5 text-sm font-semibold text-cream-50 shadow-[0_12px_30px_-10px_rgba(196,84,120,0.42)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
        >
          Reveal message
        </button>
      </div>
    </section>
  );
}
