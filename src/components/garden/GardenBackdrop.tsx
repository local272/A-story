"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";

const DESKTOP_S_PATH =
  "M 260 40 C 260 75, 260 95, 260 110 C 420 140, 680 210, 760 315 C 800 375, 580 430, 480 465 C 320 520, 220 560, 220 595 C 220 650, 650 760, 760 850 C 800 905, 360 1020, 240 1110 C 190 1150, 650 1270, 760 1370 C 800 1425, 340 1530, 240 1610 C 200 1650, 620 1720, 760 1775";

const MOBILE_WINDING_PATH =
  "M 104 149 C 104 204.0, 260 204.0, 260 259 C 260 297.5, 100 297.5, 100 336 C 100 435.0, 260 435.0, 260 534 C 260 572.5, 100 572.5, 100 611 C 100 649.5, 260 649.5, 260 688 C 260 757.0, 100 757.0, 100 826 C 100 864.5, 260 864.5, 260 903 C 260 941.5, 100 941.5, 100 980 C 100 1079.0, 260 1079.0, 260 1178 C 260 1216.5, 100 1216.5, 100 1255 C 100 1293.5, 260 1293.5, 260 1332 C 260 1431.0, 100 1431.0, 100 1530 C 100 1568.5, 260 1568.5, 260 1607 C 260 1645.5, 180 1645.5, 180 1684";

export function GardenBackdrop() {
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const haloY = useTransform(scrollYProgress, [0, 1], [0, 48]);
  const hillsY = useTransform(scrollYProgress, [0, 1], [0, -28]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* Soft romantic botanical sky & meadow gradients */}
      <div className="absolute inset-0 bg-[radial-gradient(1050px_580px_at_50%_0%,rgba(253,232,239,0.9),transparent_72%),radial-gradient(840px_540px_at_12%_42%,rgba(251,224,204,0.62),transparent_68%),radial-gradient(820px_560px_at_88%_76%,rgba(249,200,217,0.52),transparent_68%),radial-gradient(700px_480px_at_50%_100%,rgba(253,232,239,0.58),transparent_65%)]" />

      {/* Warm horizon sun-halo with subtle scroll parallax */}
      <motion.div
        style={prefersReduced ? undefined : { y: haloY }}
        className="horizon-breathe bloom-aura absolute left-1/2 top-[3%] h-[420px] w-[620px] -translate-x-1/2 rounded-full opacity-75 blur-2xl"
      />

      {/* Distant misty meadow hills (three depth planes with subtle parallax) */}
      <motion.svg
        style={prefersReduced ? undefined : { y: hillsY }}
        viewBox="0 0 1440 360"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 h-52 w-full opacity-65 sm:h-64"
      >
        <path
          d="M0,200 C260,120 520,235 800,160 C1080,88 1280,190 1440,145 L1440,360 L0,360 Z"
          fill="rgba(250, 208, 223, 0.36)"
        />
        <path
          d="M0,240 C240,155 480,270 760,195 C1040,120 1260,230 1440,175 L1440,360 L0,360 Z"
          fill="rgba(253, 232, 239, 0.78)"
        />
        <path
          d="M0,278 C320,210 620,300 960,230 C1180,185 1320,250 1440,230 L1440,360 L0,360 Z"
          fill="rgba(251, 224, 204, 0.62)"
        />
      </motion.svg>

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
      </svg>

      {/* Thin dashed path layered above the soft ribbon and below landmarks */}
      <svg
        viewBox="0 0 1000 1850"
        preserveAspectRatio="none"
        className="absolute inset-0 hidden h-full w-full md:block"
        style={{ zIndex: 5 }}
        fill="none"
      >
        <defs>
          <linearGradient id="gardenPathGradTop" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f3adc5" stopOpacity="0.9" />
            <stop offset="50%" stopColor="#e07a9a" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#f0b996" stopOpacity="0.9" />
          </linearGradient>
        </defs>
        <motion.path
          d={DESKTOP_S_PATH}
          stroke="url(#gardenPathGradTop)"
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
      </svg>

      <svg
        viewBox="0 0 360 1740"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full md:hidden"
        style={{ zIndex: 5 }}
        fill="none"
      >
        <motion.path
          d={MOBILE_WINDING_PATH}
          stroke="rgba(224, 122, 154, 0.75)"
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
