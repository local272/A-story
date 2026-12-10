"use client";

import { motion, useReducedMotion } from "framer-motion";

const DESKTOP_S_PATH =
  "M 260 110 C 420 140, 680 210, 760 315 C 800 375, 580 430, 480 465 C 320 520, 220 560, 220 595 C 220 650, 650 760, 760 850 C 800 905, 360 1020, 240 1110 C 190 1150, 650 1270, 760 1370 C 800 1425, 340 1530, 240 1610 C 200 1650, 620 1720, 760 1775";

const MOBILE_WINDING_PATH =
  "M 110 70 C 110 150, 250 150, 250 230 C 250 310, 110 310, 110 390 C 110 470, 250 470, 250 550 C 250 630, 110 630, 110 710 C 110 790, 250 790, 250 870 C 250 950, 110 950, 110 1030 C 110 1110, 250 1110, 250 1190 C 250 1270, 110 1270, 110 1350 C 110 1430, 250 1430, 250 1510 C 250 1590, 180 1620, 180 1670";

export function GardenBackdrop() {
  const prefersReduced = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* Soft romantic botanical sky & meadow gradients */}
      <div className="absolute inset-0 bg-[radial-gradient(950px_540px_at_50%_0%,rgba(253,232,239,0.85),transparent_70%),radial-gradient(780px_500px_at_15%_55%,rgba(251,224,204,0.55),transparent_65%),radial-gradient(780px_520px_at_88%_88%,rgba(249,200,217,0.45),transparent_65%)]" />

      {/* Distant misty meadow hills */}
      <svg
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 h-44 w-full opacity-55 sm:h-56"
      >
        <path
          d="M0,224 C240,140 480,260 760,185 C1040,110 1260,220 1440,165 L1440,320 L0,320 Z"
          fill="rgba(253, 232, 239, 0.72)"
        />
        <path
          d="M0,260 C320,195 620,285 960,215 C1180,170 1320,235 1440,215 L1440,320 L0,320 Z"
          fill="rgba(251, 224, 204, 0.58)"
        />
      </svg>

      {/* Desktop extended S-shaped glowing garden pathway */}
      <svg
        viewBox="0 0 1000 1850"
        preserveAspectRatio="none"
        className="absolute inset-0 hidden h-full w-full md:block"
        fill="none"
      >
        <defs>
          <linearGradient id="gardenPathGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f3adc5" stopOpacity="0.35" />
            <stop offset="50%" stopColor="#e07a9a" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#f0b996" stopOpacity="0.45" />
          </linearGradient>
        </defs>

        <path
          d={DESKTOP_S_PATH}
          stroke="rgba(249, 200, 217, 0.45)"
          strokeWidth="18"
          strokeLinecap="round"
        />

        <motion.path
          d={DESKTOP_S_PATH}
          stroke="url(#gardenPathGrad)"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeDasharray="6 10"
          animate={
            prefersReduced ? undefined : { strokeDashoffset: [0, -64] }
          }
          transition={
            prefersReduced
              ? undefined
              : { duration: 12, repeat: Infinity, ease: "linear" }
          }
        />
      </svg>

      {/* Mobile extended vertical winding garden pathway */}
      <svg
        viewBox="0 0 360 1740"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full md:hidden"
        fill="none"
      >
        <path
          d={MOBILE_WINDING_PATH}
          stroke="rgba(249, 200, 217, 0.42)"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <motion.path
          d={MOBILE_WINDING_PATH}
          stroke="rgba(224, 122, 154, 0.45)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeDasharray="5 9"
          animate={
            prefersReduced ? undefined : { strokeDashoffset: [0, -56] }
          }
          transition={
            prefersReduced
              ? undefined
              : { duration: 10, repeat: Infinity, ease: "linear" }
          }
        />
      </svg>
    </div>
  );
}
