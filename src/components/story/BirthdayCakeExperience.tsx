"use client";

import {
  FormEvent,
  MouseEvent as ReactMouseEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Flame, RotateCcw } from "lucide-react";

import {
  BIRTHDAY_CAKE_CONTENT,
  type BirthdayCakeContent,
} from "@/lib/adventures/birthday-cake-data";

/** Stage drawing box. Every cake and candle point below uses this space. */
const VIEW_W = 400;
const VIEW_TOP = 80;
const VIEW_H = 320;
const CAKE_CX = 200;

interface Tier {
  id: "bottom" | "middle" | "top";
  top: number;
  bottom: number;
  rx: number;
  ry: number;
  dripDepth: number;
  drips: number;
  shells: number;
  pearlsStep: number;
}

const TIERS: Tier[] = [
  {
    id: "bottom",
    top: 288,
    bottom: 358,
    rx: 150,
    ry: 30,
    dripDepth: 14,
    drips: 14,
    shells: 20,
    pearlsStep: 13,
  },
  {
    id: "middle",
    top: 230,
    bottom: 292,
    rx: 106,
    ry: 20,
    dripDepth: 10,
    drips: 10,
    shells: 14,
    pearlsStep: 12,
  },
  {
    id: "top",
    top: 184,
    bottom: 236,
    rx: 68,
    ry: 14,
    dripDepth: 7,
    drips: 6,
    shells: 9,
    pearlsStep: 11,
  },
];

/** Front edge of a tier's top surface, in stage units. */
const frontY = (tier: Tier, x: number) => {
  const t = Math.min(1, Math.abs(x - CAKE_CX) / tier.rx);
  return tier.top + tier.ry * Math.sqrt(Math.max(0, 1 - t * t));
};

/** The curved front face of a cylinder, from the left silhouette to the right. */
const bodyPath = (tier: Tier) => {
  const left = CAKE_CX - tier.rx;
  const right = CAKE_CX + tier.rx;
  return (
    `M ${left} ${tier.top} A ${tier.rx} ${tier.ry} 0 0 0 ${right} ${tier.top} ` +
    `L ${right} ${tier.bottom} A ${tier.rx} ${tier.ry} 0 0 1 ${left} ${tier.bottom} Z`
  );
};

/** Piped icing that hangs over the front lip of a tier, with varied drips. */
const dripPath = (tier: Tier) => {
  const step = (tier.rx * 2) / tier.drips;
  let path = `M ${CAKE_CX - tier.rx} ${tier.top}`;
  for (let i = 0; i < tier.drips; i += 1) {
    const x0 = CAKE_CX - tier.rx + i * step;
    const x1 = x0 + step;
    const xm = x0 + step * 0.5;
    const y0 = frontY(tier, x0);
    const y1 = frontY(tier, x1);
    const deep = tier.dripDepth * (0.4 + ((i * 53) % 17) / 21);
    const tip = Math.max(y0, y1) + deep;
    path += ` C ${x0 + step * 0.14} ${y0 + deep * 0.16} ${xm - step * 0.32} ${tip} ${xm} ${tip}`;
    path += ` C ${xm + step * 0.32} ${tip} ${x1 - step * 0.14} ${y1 + deep * 0.16} ${x1} ${y1}`;
  }
  path += ` L ${CAKE_CX + tier.rx} ${tier.top} Z`;
  return path;
};

/** Sugar pearl border along the foot of a tier. */
const pearlsFor = (tier: Tier) => {
  const points: { x: number; y: number }[] = [];
  const half = tier.rx - 12;
  const count = Math.round((half * 2) / tier.pearlsStep);
  for (let i = 0; i <= count; i += 1) {
    const x = CAKE_CX - half + (i * half * 2) / count;
    const t = Math.min(1, Math.abs(x - CAKE_CX) / tier.rx);
    const bulge = (tier.ry * 0.34) * Math.sqrt(Math.max(0, 1 - t * t));
    points.push({ x, y: tier.bottom - 11 + bulge });
  }
  return points;
};

/** Piped buttercream shells along the foot of a tier. */
const shellsFor = (tier: Tier) => {
  const half = tier.rx - 8;
  return Array.from({ length: tier.shells }, (_, i) => {
    const x = CAKE_CX - half + (i * half * 2) / (tier.shells - 1);
    const t = Math.min(1, Math.abs(x - CAKE_CX) / tier.rx);
    const bulge = (tier.ry * 0.32) * Math.sqrt(Math.max(0, 1 - t * t));
    return { x, y: tier.bottom - 20 + bulge };
  });
};

/** Faint vertical piping strokes, for real icing texture. */
const pipingFor = (tier: Tier) => {
  const count = tier.id === "bottom" ? 15 : tier.id === "middle" ? 11 : 7;
  const left = CAKE_CX - tier.rx + 9;
  const right = CAKE_CX + tier.rx - 9;
  const step = (right - left) / (count - 1);
  return Array.from({ length: count }, (_, i) => left + i * step);
};

const ROSES: { x: number; y: number; scale: number; tone: string; rotate: number }[] = [
  { x: 66, y: 318, scale: 1.02, tone: "#f0a0b4", rotate: -8 },
  { x: 334, y: 318, scale: 1.02, tone: "#f0a0b4", rotate: 8 },
  { x: 104, y: 250, scale: 0.68, tone: "#f4b0c0", rotate: -6 },
  { x: 296, y: 250, scale: 0.68, tone: "#f4b0c0", rotate: 6 },
];

interface CandleSpec {
  id: string;
  index: number;
  x: number;
  baseY: number;
  height: number;
  flameY: number;
  wickY: number;
  row: number;
}

/** Hand-placed 19 candles across the 3 tiers for her 19th birthday.
 *  9 on bottom tier, 6 on middle tier, 4 on top tier = 19 candles. */
const CANDLE_LAYOUT: { x: number; y: number; h: number; row: number }[] = [
  // Bottom tier (9)
  { x: 58, y: 296, h: 40, row: 0 },
  { x: 88, y: 306, h: 52, row: 0 },
  { x: 122, y: 312, h: 44, row: 0 },
  { x: 160, y: 315, h: 56, row: 0 },
  { x: 200, y: 317, h: 60, row: 0 },
  { x: 240, y: 315, h: 54, row: 0 },
  { x: 278, y: 312, h: 42, row: 0 },
  { x: 312, y: 306, h: 50, row: 0 },
  { x: 342, y: 296, h: 44, row: 0 },
  // Middle tier (6)
  { x: 102, y: 229, h: 38, row: 1 },
  { x: 132, y: 244, h: 48, row: 1 },
  { x: 166, y: 248, h: 42, row: 1 },
  { x: 234, y: 248, h: 44, row: 1 },
  { x: 268, y: 244, h: 50, row: 1 },
  { x: 298, y: 229, h: 36, row: 1 },
  // Top tier (4)
  { x: 152, y: 192, h: 30, row: 2 },
  { x: 184, y: 173, h: 40, row: 2 },
  { x: 216, y: 173, h: 38, row: 2 },
  { x: 248, y: 192, h: 28, row: 2 },
];

const CANDLES: CandleSpec[] = CANDLE_LAYOUT.map((spec, index) => ({
  id: `candle-${index}`,
  index,
  x: spec.x,
  baseY: spec.y,
  height: spec.h,
  wickY: spec.y - spec.h,
  flameY: spec.y - spec.h - 11,
  row: spec.row,
}));

/** Back candles at the top of each tier are drawn before the lower front ones. */
const CANDLES_BY_DEPTH = [...CANDLES].sort((a, b) => a.baseY - b.baseY);

const ALL_CANDLE_IDS = CANDLES.map((candle) => candle.id);
const CHAPTER_SLUG = "birthday-cake";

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

/** Tapered candle body: narrow at the top, a little wider at the foot. */
const candleBodyPath = (candle: CandleSpec) => {
  const topHalf = 4.2;
  const footHalf = 5.2;
  const top = candle.wickY;
  const bottom = candle.baseY;
  const lip = 2.6;
  return (
    `M ${candle.x - topHalf} ${top + lip * 0.4} ` +
    `Q ${candle.x - topHalf - 1.1} ${(top + bottom) / 2} ${candle.x - footHalf} ${bottom} ` +
    `A ${footHalf} 2.1 0 0 0 ${candle.x + footHalf} ${bottom} ` +
    `Q ${candle.x + topHalf + 1.1} ${(top + bottom) / 2} ${candle.x + topHalf} ${top + lip * 0.4} Z`
  );
};

const flamePath = (x: number, y: number) =>
  `M ${x} ${y - 16} C ${x + 5.8} ${y - 8.6} ${x + 8} ${y - 1.6} ${x + 4.4} ${y + 3.6} ` +
  `C ${x + 2.4} ${y + 6.8} ${x - 2.4} ${y + 6.8} ${x - 4.4} ${y + 3.6} ` +
  `C ${x - 8} ${y - 1.6} ${x - 5.8} ${y - 8.6} ${x} ${y - 16} Z`;

const HEART_PATH =
  "M0 6.4 C-1.8 5 -8.6 0.6 -8.6 -3.6 C-8.6 -6.6 -6.4 -8.6 -3.6 -8.6 " +
  "C-1.9 -8.6 -0.6 -7.9 0 -6.7 C0.6 -7.9 1.9 -8.6 3.6 -8.6 " +
  "C6.4 -8.6 8.6 -6.6 8.6 -3.6 C8.6 0.6 1.8 5 0 6.4 Z";

type Scene = "dream" | "candles" | "wish" | "celebration" | "finale";

interface ConfettiPiece {
  id: number;
  angle: number;
  radius: number;
  travel: number;
  size: number;
  color: string;
  delay: number;
  duration: number;
  spin: number;
  depth: number;
}

interface PetalPiece {
  id: number;
  x: number;
  size: number;
  drift: number;
  color: string;
  delay: number;
  duration: number;
  rotate: number;
  depth: number;
}

interface HeartPiece {
  id: number;
  offsetX: number;
  offsetY: number;
  rise: number;
  drift: number;
  size: number;
  color: string;
  delay: number;
  duration: number;
  rotate: number;
}

interface SparkPiece {
  id: number;
  x: number;
  y: number;
  size: number;
  delay: number;
  duration: number;
}

const CONFETTI_COLORS = ["#f2789a", "#f9a8bd", "#ef5f86", "#fbd0bb", "#e85579", "#fff3e2", "#e9b98f"];
const HEART_COLORS = ["#ec8fa8", "#f4afc0", "#e07a97", "#f7c0cd"];
const PETAL_COLORS = ["#f7b6c6", "#f9c9d4", "#ef9fb4", "#fbd7dd"];
const SPARK_COLORS = ["#fbe3c4", "#fff3dd", "#f7d5c0"];

function makeRandom(seed: number) {
  let value = seed % 2147483647;
  if (value <= 0) value += 2147483646;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

function makeCelebration(seed: number) {
  const random = makeRandom(seed);
  const confetti: ConfettiPiece[] = [];
  const petals: PetalPiece[] = [];
  const hearts: HeartPiece[] = [];
  const sparks: SparkPiece[] = [];

  for (let i = 0; i < 86; i += 1) {
    const spread = i / 86;
    confetti.push({
      id: i,
      angle: spread * Math.PI * 2 + (random() - 0.5) * 0.22,
      radius: 70 + random() * 96,
      travel: 280 + random() * 400,
      size: 6 + random() * 6,
      color: CONFETTI_COLORS[Math.floor(random() * CONFETTI_COLORS.length)],
      delay: 0.16 + random() * 0.44,
      duration: 1.7 + random() * 0.9,
      spin: (random() - 0.5) * 720,
      depth: 0.6 + random() * 0.6,
    });
  }

  for (let i = 0; i < 24; i += 1) {
    petals.push({
      id: i,
      x: -4 + random() * 108,
      size: 6 + random() * 6,
      drift: (random() - 0.5) * 180,
      color: PETAL_COLORS[Math.floor(random() * PETAL_COLORS.length)],
      delay: 0.06 + random() * 0.8,
      duration: 3.2 + random() * 1.8,
      rotate: (random() - 0.5) * 420,
      depth: 0.55 + random() * 0.75,
    });
  }

  for (let i = 0; i < 16; i += 1) {
    hearts.push({
      id: i,
      offsetX: (random() - 0.5) * 220,
      offsetY: (random() - 0.5) * 90,
      rise: 200 + random() * 160,
      drift: (random() - 0.5) * 90,
      size: 11 + random() * 9,
      color: HEART_COLORS[Math.floor(random() * HEART_COLORS.length)],
      delay: 0.34 + random() * 0.8,
      duration: 2.6 + random() * 1.1,
      rotate: (random() - 0.5) * 26,
    });
  }

  for (let i = 0; i < 38; i += 1) {
    sparks.push({
      id: i,
      x: random() * 100,
      y: 8 + random() * 78,
      size: 2.4 + random() * 3.4,
      delay: 0.15 + random() * 1.3,
      duration: 1.4 + random() * 1.2,
    });
  }

  return { confetti, petals, hearts, sparks };
}

function SugarRose({
  x,
  y,
  scale,
  tone,
  rotate,
}: {
  x: number;
  y: number;
  scale: number;
  tone: string;
  rotate: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`}>
      <ellipse cx={0} cy={3.4} rx={10.5} ry={3.2} fill="#a95f74" opacity={0.18} />
      {/* soft sage leaves */}
      <path d="M -7 1 C -13 0.4 -16.4 -2.6 -18.4 -6.8 C -13.2 -7.2 -8.4 -4 -6 -0.4 Z" fill="#cbd6c3" />
      <path d="M -8.2 2.6 C -13.4 3.8 -18 2.2 -20.6 -0.8 C -15.6 -3.6 -10.6 -2.6 -8 -0.6 Z" fill="#b6c6ac" />
      <path d="M 7 1 C 13 0.4 16.4 -2.6 18.4 -6.8 C 13.2 -7.2 8.4 -4 6 -0.4 Z" fill="#cbd6c3" />
      <path d="M 8.2 2.6 C 13.4 3.8 18 2.2 20.6 -0.8 C 15.6 -3.6 10.6 -2.6 8 -0.6 Z" fill="#b6c6ac" />
      {/* layered fondant petals */}
      <path
        d="M -10.4 0 C -10.4 -6.6 -5.6 -10.2 0 -10.2 C 5.6 -10.2 10.4 -6.6 10.4 0 C 10.4 5.4 5.4 8.6 0 8.6 C -5.4 8.6 -10.4 5.4 -10.4 0 Z"
        fill={tone}
      />
      <path
        d="M -10.4 0 C -10.4 -6.6 -5.6 -10.2 0 -10.2 C 3 -10.2 5.6 -8.6 7.2 -6 C 1 -7.4 -4 -4.4 -6.4 0.6 C -7.8 3.8 -6 7 -3.2 8.2 C -7.6 7.6 -10.4 4.4 -10.4 0 Z"
        fill="#fde6ec"
        opacity={0.9}
      />
      <path d="M -7.2 -0.4 C -7.2 -5 -3.8 -7.4 0 -7.4 C 3.8 -7.4 7.2 -5 7.2 -0.4 C 7.2 3.4 3.8 6 0 6 C -3.8 6 -7.2 3.4 -7.2 -0.4 Z" fill="#fbe3e8" />
      <path d="M -4.6 -0.2 C -4.6 -3.2 -2.6 -4.8 0 -4.8 C 2.6 -4.8 4.6 -3.2 4.6 -0.2 C 4.6 2.2 2.6 3.8 0 3.8 C -2.6 3.8 -4.6 2.2 -4.6 -0.2 Z" fill="#ef9fb2" />
      <path d="M -2.4 0 C -2.4 -1.6 -1.2 -2.6 0 -2.6 C 1.2 -2.6 2.4 -1.6 2.4 0 C 2.4 1.4 1.2 2.2 0 2.2 C -1.2 2.2 -2.4 1.4 -2.4 0 Z" fill="#e285a0" />
      <ellipse cx={-2.6} cy={-2.8} rx={2} ry={1.1} fill="#fff7f8" opacity={0.75} transform="rotate(-28 -2.6 -2.8)" />
    </g>
  );
}

function TierGroup({ tier }: { tier: Tier }) {
  const pearls = pearlsFor(tier);
  const shells = shellsFor(tier);
  const piping = pipingFor(tier);
  const body = bodyPath(tier);
  const drips = dripPath(tier);
  const ribbonY = tier.bottom - 24;

  return (
    <g>
      {/* contact shadow cast onto the tier below */}
      <ellipse
        cx={CAKE_CX}
        cy={tier.top + 5}
        rx={tier.rx * 0.97}
        ry={tier.ry * 0.85}
        fill="#93505f"
        opacity={0.22}
        filter="url(#soft-blur)"
      />

      {/* curved body: base colour, side light, foot occlusion */}
      <path d={body} fill={`url(#body-${tier.id})`} />
      <path d={body} fill="url(#side-light)" />
      <path d={body} fill="url(#side-shade)" />
      <path d={body} fill="url(#tier-foot)" />

      {/* vertical piping texture */}
      <g stroke="#fffdfc" strokeWidth={1.5} strokeLinecap="round" opacity={0.42} fill="none">
        {piping.map((x, i) => (
          <path
            key={`piping-${tier.id}-${i}`}
            d={`M ${x} ${tier.top + tier.ry * 0.75} Q ${x + 2.6} ${(tier.top + tier.bottom) / 2} ${x} ${tier.bottom - 28}`}
          />
        ))}
      </g>

      {/* satin ribbon band with a soft sheen and edge shadow */}
      <path d={body} fill="none" />
      <rect
        x={CAKE_CX - tier.rx + 6}
        y={ribbonY}
        width={(tier.rx - 6) * 2}
        height={11}
        rx={5}
        fill="url(#satin)"
        opacity={0.94}
      />
      <rect
        x={CAKE_CX - tier.rx + 6}
        y={ribbonY + 1.6}
        width={(tier.rx - 6) * 2}
        height={1.6}
        rx={0.8}
        fill="#fff4f6"
        opacity={0.6}
      />
      <rect
        x={CAKE_CX - tier.rx + 6}
        y={ribbonY + 9.2}
        width={(tier.rx - 6) * 2}
        height={1.6}
        rx={0.8}
        fill="#a95a72"
        opacity={0.22}
      />

      {/* piped buttercream shells at the foot */}
      <g fill="none" strokeLinecap="round">
        {shells.map((shell, i) => (
          <g key={`shell-${tier.id}-${i}`}>
            <path d={`M ${shell.x} ${shell.y} q 3.4 -5 6.8 0`} stroke="#c07f8f" strokeWidth={2.4} opacity={0.22} transform="translate(0 1.4)" />
            <path d={`M ${shell.x} ${shell.y} q 3.4 -5 6.8 0`} stroke="#fffaf5" strokeWidth={2.1} opacity={0.85} />
          </g>
        ))}
      </g>

      {/* sugar pearls with highlights */}
      {pearls.map((pearl, i) => (
        <g key={`pearl-${tier.id}-${i}`}>
          <circle cx={pearl.x} cy={pearl.y + 0.5} r={tier.id === "top" ? 2.3 : 2.7} fill="#b97b8b" opacity={0.18} />
          <circle cx={pearl.x} cy={pearl.y} r={tier.id === "top" ? 2.2 : 2.6} fill="url(#pearl)" />
          <circle cx={pearl.x - 0.8} cy={pearl.y - 0.9} r={0.9} fill="#ffffff" opacity={0.9} />
        </g>
      ))}

      {/* icing top surface */}
      <ellipse
        cx={CAKE_CX}
        cy={tier.top}
        rx={tier.rx}
        ry={tier.ry}
        fill="url(#icing-top)"
        stroke="#f2d6d6"
        strokeWidth={1}
      />
      {/* inner soft shadow near the back of the surface */}
      <ellipse
        cx={CAKE_CX}
        cy={tier.top - tier.ry * 0.34}
        rx={tier.rx * 0.84}
        ry={tier.ry * 0.5}
        fill="#e8b9bd"
        opacity={0.16}
      />
      {/* glossy top highlight */}
      <ellipse
        cx={CAKE_CX - tier.rx * 0.16}
        cy={tier.top - tier.ry * 0.32}
        rx={tier.rx * 0.52}
        ry={tier.ry * 0.34}
        fill="#fffdfb"
        opacity={0.62}
      />

      {/* icing that pours over the front lip */}
      <path d={drips} fill="#c08393" opacity={0.13} transform="translate(0 2.4)" />
      <path d={drips} fill="url(#icing-drip)" />
    </g>
  );
}

interface CakeProps {
  litIds: Set<string>;
  smokeIds: string[];
  embers: boolean;
  reducedMotion: boolean;
}

function CakeStage({ litIds, smokeIds, embers, reducedMotion }: CakeProps) {
  return (
    <svg
      viewBox={`0 ${VIEW_TOP} ${VIEW_W} ${VIEW_H}`}
      className="relative block h-auto w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="body-bottom" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fdeae4" />
          <stop offset="46%" stopColor="#f6c9ce" />
          <stop offset="100%" stopColor="#e2a0ae" />
        </linearGradient>
        <linearGradient id="body-middle" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff3ec" />
          <stop offset="46%" stopColor="#fbdbd5" />
          <stop offset="100%" stopColor="#efb3b8" />
        </linearGradient>
        <linearGradient id="body-top" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fffcf7" />
          <stop offset="50%" stopColor="#fdeee4" />
          <stop offset="100%" stopColor="#f6cfcd" />
        </linearGradient>
        <linearGradient id="side-light" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#8d3f57" stopOpacity="0.2" />
          <stop offset="12%" stopColor="#ffffff" stopOpacity="0.34" />
          <stop offset="34%" stopColor="#ffffff" stopOpacity="0.06" />
          <stop offset="62%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="88%" stopColor="#7d3350" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#7d3350" stopOpacity="0.32" />
        </linearGradient>
        <linearGradient id="side-shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.24" />
          <stop offset="28%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="100%" stopColor="#7a2f47" stopOpacity="0.1" />
        </linearGradient>
        <linearGradient id="tier-foot" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.55" stopColor="#8a3f55" stopOpacity="0" />
          <stop offset="1" stopColor="#8a3f55" stopOpacity="0.26" />
        </linearGradient>
        <radialGradient id="icing-top" cx="0.4" cy="0.32" r="0.82">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="58%" stopColor="#fff9f5" />
          <stop offset="100%" stopColor="#f8e2df" />
        </radialGradient>
        <linearGradient id="icing-drip" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fffdfa" />
          <stop offset="62%" stopColor="#fff8f2" />
          <stop offset="100%" stopColor="#f7e3de" />
        </linearGradient>
        <linearGradient id="satin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f9cfd6" />
          <stop offset="34%" stopColor="#f1a8bb" />
          <stop offset="52%" stopColor="#fbdbe0" />
          <stop offset="76%" stopColor="#e996ab" />
          <stop offset="100%" stopColor="#df8aa0" />
        </linearGradient>
        <linearGradient id="wax" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#fffdf8" />
          <stop offset="42%" stopColor="#fdf3ea" />
          <stop offset="100%" stopColor="#f3d7cd" />
        </linearGradient>
        <linearGradient id="wax-blush" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#fff6f4" />
          <stop offset="42%" stopColor="#fbd9dc" />
          <stop offset="100%" stopColor="#eeb7c1" />
        </linearGradient>
        <linearGradient id="wax-honey" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#fffaf0" />
          <stop offset="42%" stopColor="#fbe8cf" />
          <stop offset="100%" stopColor="#f0c9a6" />
        </linearGradient>
        <radialGradient id="pearl" cx="0.35" cy="0.3">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor="#fff6f1" />
          <stop offset="100%" stopColor="#f3d8d8" />
        </radialGradient>
        <linearGradient id="plate" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fffaf6" />
          <stop offset="58%" stopColor="#fbe3d9" />
          <stop offset="100%" stopColor="#efc4c8" />
        </linearGradient>
        <radialGradient id="plate-top" cx="0.46" cy="0.3" r="0.8">
          <stop offset="0%" stopColor="#fffdfb" />
          <stop offset="62%" stopColor="#fdf0e7" />
          <stop offset="100%" stopColor="#f6d9d2" />
        </radialGradient>
        <radialGradient id="flame-edge">
          <stop offset="0%" stopColor="#fffdf0" />
          <stop offset="36%" stopColor="#ffe0a8" />
          <stop offset="76%" stopColor="#fbaf65" />
          <stop offset="100%" stopColor="#f2944f" />
        </radialGradient>
        <radialGradient id="flame-core">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="70%" stopColor="#fff6d2" />
          <stop offset="100%" stopColor="#ffe9b0" stopOpacity="0.55" />
        </radialGradient>
        <radialGradient id="flame-halo">
          <stop offset="0%" stopColor="#ffd9a6" stopOpacity="0.55" />
          <stop offset="52%" stopColor="#ffcfa0" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#ffcfa0" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="candle-pool">
          <stop offset="0%" stopColor="#ffd9a2" stopOpacity="0.55" />
          <stop offset="60%" stopColor="#ffcaa0" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#ffcaa0" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ember">
          <stop offset="0%" stopColor="#ffbe7a" stopOpacity="0.85" />
          <stop offset="55%" stopColor="#f59a6c" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#f59a6c" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="cake-glow">
          <stop offset="0%" stopColor="#ffe6d8" stopOpacity="0.8" />
          <stop offset="46%" stopColor="#ffd7d9" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#ffd7d9" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="finale-warm">
          <stop offset="0%" stopColor="#ffd7a2" stopOpacity="0.3" />
          <stop offset="55%" stopColor="#ffc49c" stopOpacity="0.13" />
          <stop offset="100%" stopColor="#ffc49c" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="heart-gem" cx="0.35" cy="0.3">
          <stop offset="0%" stopColor="#fbd0db" />
          <stop offset="60%" stopColor="#ee9bb2" />
          <stop offset="100%" stopColor="#dc7d99" />
        </radialGradient>
        <filter id="soft-blur" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3.4" />
        </filter>
      </defs>

      {/* warm light living behind the cake */}
      <ellipse cx={CAKE_CX} cy={252} rx={224} ry={196} fill="url(#cake-glow)" />

      {/* plate: cast shadow, foot, rim, reflective top */}
      <ellipse cx={CAKE_CX} cy={374} rx={198} ry={24} fill="#9c5068" opacity={0.26} filter="url(#soft-blur)" />
      <ellipse cx={CAKE_CX} cy={366} rx={194} ry={27} fill="#c07d90" opacity={0.3} />
      <ellipse cx={CAKE_CX} cy={359} rx={194} ry={25} fill="url(#plate)" />
      <ellipse cx={CAKE_CX} cy={354} rx={190} ry={23} fill="url(#plate-top)" />
      <ellipse cx={CAKE_CX} cy={354} rx={183} ry={21.5} fill="none" stroke="#dfb595" strokeWidth={1.8} opacity={0.85} />
      <ellipse cx={CAKE_CX} cy={352} rx={166} ry={16} fill="#fffaf7" opacity={0.9} />
      <ellipse cx={CAKE_CX} cy={353} rx={142} ry={12} fill="#efc3c6" opacity={0.3} />
      <ellipse cx={CAKE_CX} cy={349} rx={104} ry={7.5} fill="#f8dccb" opacity={0.55} />
      <path d="M 86 350 A 114 13 0 0 0 314 350" fill="none" stroke="#fff" strokeWidth={2.4} opacity={0.42} />
      <path d="M 58 362 A 160 20 0 0 0 342 362" fill="none" stroke="#ffffff" strokeWidth={1.6} opacity={0.5} />

      {TIERS.map((tier) => (
        <TierGroup key={tier.id} tier={tier} />
      ))}

      {/* heart medallion on the middle tier */}
      <g>
        <circle cx={CAKE_CX} cy={268} r={11} fill="#fff6f4" opacity={0.92} />
        <circle cx={CAKE_CX} cy={268} r={11} fill="none" stroke="#f0c3b0" strokeWidth={1} opacity={0.8} />
        <path
          d="M 200 275.4 c -3.4 -2.6 -9 -6.4 -9 -10.4 c 0 -2.9 2.2 -4.9 4.8 -4.9 c 1.7 0 3.2 0.9 4.2 2.3 c 1 -1.4 2.5 -2.3 4.2 -2.3 c 2.6 0 4.8 2 4.8 4.9 c 0 4 -5.6 7.8 -9 10.4 z"
          fill="url(#heart-gem)"
        />
        <ellipse cx={196} cy={262} rx={2.6} ry={1.7} fill="#fff2f5" opacity={0.8} transform="rotate(-24 196 262)" />
      </g>

      {/* satin ribbon bow on the bottom tier */}
      <g transform="translate(200 336)">
        <path d="M 0 0 C -8 -11 -22 -12 -22 -3 C -22 4 -12 6 0 2 Z" fill="url(#satin)" />
        <path d="M 0 0 C 8 -11 22 -12 22 -3 C 22 4 12 6 0 2 Z" fill="url(#satin)" />
        <path d="M 0 0 C -4 -6 -12 -7 -12 -2 C -12 2 -6 3 0 1 Z" fill="#fde4e6" opacity={0.55} />
        <path d="M 0 0 C 4 -6 12 -7 12 -2 C 12 2 6 3 0 1 Z" fill="#fde4e6" opacity={0.45} />
        <path d="M -3 1 L -8 16 L -2 13 Z" fill="#e58ea6" />
        <path d="M 3 1 L 8 16 L 2 13 Z" fill="#e58ea6" />
        <circle r={3.6} fill="#f6b3c3" />
        <circle cx={-1} cy={-1.2} r={1.3} fill="#fff3f5" opacity={0.85} />
      </g>

      {/* fondant roses */}
      {ROSES.map((rose, i) => (
        <SugarRose key={`rose-${i}`} {...rose} />
      ))}

      {/* finale warmth: a soft amber veil over the icing and gentle cream highlights */}
      {embers ? (
        <g>
          <ellipse cx={CAKE_CX} cy={264} rx={176} ry={130} fill="url(#finale-warm)" />
          <ellipse cx={CAKE_CX} cy={187} rx={50} ry={6.5} fill="#ffeed6" opacity={0.62} />
          <ellipse cx={CAKE_CX} cy={233} rx={80} ry={9.5} fill="#ffeed6" opacity={0.46} />
          <ellipse cx={CAKE_CX} cy={292} rx={116} ry={12} fill="#ffeed6" opacity={0.3} />
        </g>
      ) : null}

      {/* the nineteen candles, back rows first */}
      {CANDLES_BY_DEPTH.map((candle) => {
        const lit = litIds.has(candle.id);
        const top = candle.wickY;
        const waxFill =
          candle.index % 3 === 1
            ? "url(#wax-blush)"
            : candle.index % 3 === 2
              ? "url(#wax-honey)"
              : "url(#wax)";

        return (
          <g key={candle.id}>
            {/* warm light that the flame throws onto the icing */}
            {lit ? (
              <>
                <ellipse cx={candle.x} cy={candle.baseY + 1.5} rx={16} ry={5.4} fill="url(#candle-pool)" opacity={0.9} />
                <ellipse cx={candle.x} cy={top + 6} rx={9} ry={10} fill="url(#flame-halo)" opacity={0.45} />
              </>
            ) : null}
            <ellipse cx={candle.x} cy={candle.baseY} rx={5.8} ry={1.9} fill="#a95f74" opacity={0.24} />
            <path d={candleBodyPath(candle)} fill={waxFill} stroke="#e8c6bf" strokeWidth={0.65} />
            {/* soft highlight and a darker edge for round wax */}
            <path
              d={`M ${candle.x - 1.8} ${top + 3} L ${candle.x - 2.6} ${candle.baseY - 2}`}
              stroke="#ffffff"
              strokeWidth={1.1}
              strokeLinecap="round"
              opacity={0.55}
            />
            <path
              d={`M ${candle.x + 2.6} ${top + 3} L ${candle.x + 3.4} ${candle.baseY - 2}`}
              stroke="#b97d86"
              strokeWidth={0.9}
              strokeLinecap="round"
              opacity={0.22}
            />
            {/* wax lip and a soft running drip */}
            <ellipse cx={candle.x} cy={top + 1} rx={4.1} ry={1.7} fill="#fffdf8" />
            <ellipse cx={candle.x} cy={top + 1} rx={4.1} ry={1.7} fill="none" stroke="#e9cbc2" strokeWidth={0.5} opacity={0.7} />
            <path
              d={`M ${candle.x + 1.6} ${top + 1.4} q 1.5 4 0.4 7 q -1.3 2.4 -2.2 0.4 q -0.9 -2.2 1.8 -7.4 Z`}
              fill="#fdf1e6"
              opacity={0.92}
            />
            <line x1={candle.x} y1={top + 0.6} x2={candle.x} y2={top - 3.8} stroke="#5f3d2e" strokeWidth={1.3} strokeLinecap="round" />

            <AnimatePresence>
              {lit ? (
                <motion.g
                  key={`flame-${candle.id}`}
                  style={{ transformOrigin: `${candle.x}px ${candle.flameY + 6}px` }}
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{
                    opacity: 1,
                    scale: 1,
                    ...(reducedMotion
                      ? {}
                      : {
                          rotate: [-2.4, 2.2, -1.4, 2.6, -2.4],
                          scaleY: [1, 1.05, 0.97, 1.03, 1],
                        }),
                  }}
                  exit={{ opacity: 0, scale: 0.35, y: -5 }}
                  transition={{
                    opacity: { duration: 0.22 },
                    scale: { duration: 0.22 },
                    rotate: {
                      duration: 1.7 + (candle.index % 5) * 0.24,
                      repeat: Infinity,
                      ease: "easeInOut",
                      delay: (candle.index % 7) * 0.09,
                    },
                    scaleY: {
                      duration: 1.9 + (candle.index % 4) * 0.22,
                      repeat: Infinity,
                      ease: "easeInOut",
                      delay: (candle.index % 5) * 0.11,
                    },
                  }}
                >
                  <circle cx={candle.x} cy={candle.flameY + 1} r={20} fill="url(#flame-halo)" opacity={0.85} />
                  <path d={flamePath(candle.x, candle.flameY)} fill="url(#flame-edge)" />
                  <path d={flamePath(candle.x, candle.flameY)} fill="none" stroke="#ffb066" strokeWidth={0.7} opacity={0.5} />
                  <ellipse cx={candle.x} cy={candle.flameY + 1.2} rx={2.5} ry={5.4} fill="url(#flame-core)" />
                  <ellipse cx={candle.x} cy={candle.flameY + 4.6} rx={1.5} ry={1.9} fill="#9dc5ff" opacity={0.55} />
                </motion.g>
              ) : null}
            </AnimatePresence>

            {/* a small ember keeps the cake warm once the flame is gone */}
            {!lit && embers ? (
              <>
                <circle cx={candle.x} cy={top - 2.4} r={8} fill="url(#ember)" opacity={0.85} />
                <circle cx={candle.x} cy={top - 2.4} r={1.6} fill="#ffd7a4" opacity={0.9} />
              </>
            ) : null}

            {smokeIds.includes(candle.id)
              ? [0, 1, 2].map((puff) => (
                  <motion.g
                    key={`smoke-${candle.id}-${puff}`}
                    initial={{ opacity: 0.6, y: 0 }}
                    animate={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -30 - puff * 10 }}
                    transition={{ duration: 1.6, delay: puff * 0.16, ease: "easeOut" }}
                  >
                    <circle
                      cx={candle.x + (puff - 1) * 2.4}
                      cy={top - 4}
                      r={2.2 + puff * 1.7}
                      fill="#c9b0b4"
                      opacity={0.4}
                    />
                  </motion.g>
                ))
              : null}
          </g>
        );
      })}
    </svg>
  );
}

interface StageBox {
  w: number;
  h: number;
  ox: number;
  oy: number;
  cw: number;
  ch: number;
}

interface CelebrationOverlayProps {
  box: StageBox;
  seed: number;
  reducedMotion: boolean;
  finale: boolean;
}

function CelebrationOverlay({ box, seed, reducedMotion, finale }: CelebrationOverlayProps) {
  const pieces = useMemo(() => makeCelebration(seed), [seed]);
  const scale = Math.max(0.62, Math.min(1.25, box.w / 1180));
  const left = `${box.ox}%`;
  const top = `${box.oy}%`;

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      {/* rose and cream bloom behind the cake */}
      <motion.div
        className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          left,
          top,
          width: "min(76vw, 860px)",
          height: "min(76vw, 860px)",
          background:
            "radial-gradient(circle, rgba(255,243,220,0.8) 0%, rgba(255,205,182,0.48) 28%, rgba(243,163,186,0.24) 56%, rgba(243,163,186,0) 74%)",
        }}
        initial={{ opacity: 0, scale: 0.55 }}
        animate={
          reducedMotion
            ? { opacity: finale ? 0.16 : 0.35, scale: 1 }
            : finale
              ? { opacity: 0.2, scale: 1.16 }
              : { opacity: [0, 0.82, 0.46], scale: [0.55, 1.06, 1.2] }
        }
        transition={
          reducedMotion
            ? { duration: 0.4 }
            : finale
              ? { duration: 1.2, ease: "easeOut" }
              : { duration: 1.9, times: [0, 0.34, 1], ease: "easeOut" }
        }
      />

      {!reducedMotion ? (
        <>
          {/* brief cinematic flash */}
          <motion.div
            className="absolute inset-0"
            style={{
              background: `radial-gradient(circle at ${box.ox}% ${box.oy}%, rgba(255,251,241,0.92) 0%, rgba(255,241,226,0.4) 34%, rgba(255,241,226,0) 68%)`,
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.55, 0] }}
            transition={{ duration: 1, times: [0, 0.22, 1], ease: "easeOut" }}
          />

          {/* champagne light specks */}
          {pieces.sparks.map((spark) => (
            <motion.span
              key={`spark-${spark.id}`}
              className="absolute rounded-full"
              style={{
                left: `${spark.x}%`,
                top: `${spark.y}%`,
                width: spark.size,
                height: spark.size,
                background: SPARK_COLORS[spark.id % SPARK_COLORS.length],
                boxShadow: "0 0 8px 2px rgba(255,224,186,0.55)",
              }}
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: [0, 0.95, 0.4, 0.9, 0], scale: [0.4, 1.1, 0.85, 1, 0.5] }}
              transition={{ duration: spark.duration, delay: spark.delay, ease: "easeInOut" }}
            />
          ))}

          {/* confetti bursting out of the cake into both sides */}
          {pieces.confetti.map((piece) => {
            const startX = Math.cos(piece.angle) * piece.radius * scale;
            const startY = Math.sin(piece.angle) * piece.radius * scale * 0.55;
            // The cake sits left of centre on desktop, so rightward pieces
            // travel farther to reach the copy side of the stage.
            const rightward = Math.cos(piece.angle) > 0.12;
            const travel = piece.travel * scale * piece.depth * (rightward ? 1.32 : 1);
            const dx = Math.cos(piece.angle) * travel;
            const dy = Math.sin(piece.angle) * travel * 0.82 - 22 * scale;
            const fall = 140 * scale * piece.depth;
            return (
              <motion.span
                key={`confetti-${piece.id}`}
                className="absolute"
                style={{
                  left,
                  top,
                  width: piece.size,
                  height: piece.size * 0.62,
                  backgroundColor: piece.color,
                  borderRadius: 1.5,
                }}
                initial={{ x: startX - piece.size / 2, y: startY - piece.size / 2, opacity: 0, rotate: 0, scale: 0.4 }}
                animate={{
                  x: startX + dx,
                  y: [startY, startY + dy * 0.62, startY + dy + fall],
                  opacity: [0, 1, 1, 0],
                  rotate: piece.spin,
                  scale: [0.4, 1, 0.95, 0.8],
                }}
                transition={{
                  duration: piece.duration,
                  delay: piece.delay,
                  ease: [0.16, 1, 0.3, 1],
                  times: [0, 0.12, 0.72, 1],
                }}
              />
            );
          })}

          {/* petals drifting across the whole stage */}
          {pieces.petals.map((petal) => (
            <motion.span
              key={`petal-${petal.id}`}
              className="absolute rounded-[50%]"
              style={{
                left: `${petal.x}%`,
                top: -24,
                width: petal.size,
                height: petal.size * 1.7,
                background: petal.color,
                opacity: 0.9,
                filter: petal.depth < 0.8 ? "blur(0.8px)" : undefined,
              }}
              initial={{ y: 0, x: 0, opacity: 0, rotate: 0 }}
              animate={{
                y: box.h + 60,
                x: [0, petal.drift * 0.5, petal.drift],
                opacity: [0, 0.95, 0.85, 0],
                rotate: petal.rotate,
              }}
              transition={{ duration: petal.duration, delay: petal.delay, ease: "easeInOut" }}
            />
          ))}

          {/* hearts rising past the cake and the copy */}
          {pieces.hearts.map((heart) => (
            <motion.span
              key={`heart-${heart.id}`}
              className="absolute"
              style={{
                left,
                top,
                width: heart.size,
                height: heart.size,
                marginLeft: -heart.size / 2,
                marginTop: -heart.size / 2,
                color: heart.color,
              }}
              initial={{ x: heart.offsetX * scale, y: heart.offsetY * scale, opacity: 0, scale: 0.4 }}
              animate={{
                x: [heart.offsetX * scale, heart.offsetX * scale + heart.drift * scale],
                y: heart.offsetY * scale - heart.rise * scale,
                opacity: [0, 0.95, 0.8, 0],
                rotate: heart.rotate,
                scale: [0.4, 1, 0.95],
              }}
              transition={{ duration: heart.duration, delay: heart.delay, ease: "easeOut" }}
            >
              <svg viewBox="-9 -9 18 18" className="h-full w-full" fill="currentColor">
                <path d={HEART_PATH} />
              </svg>
            </motion.span>
          ))}
        </>
      ) : null}
    </div>
  );
}

function WaxSeal() {
  return (
    <span className="relative mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center">
      <span
        aria-hidden="true"
        className="absolute inset-0 rounded-full"
        style={{ background: "radial-gradient(circle at 35% 28%, #f4a9ba 0%, #d9718f 58%, #b85272 100%)" }}
      />
      <span aria-hidden="true" className="absolute inset-[3px] rounded-full border border-white/45" />
      <svg viewBox="-9 -9 18 18" className="relative h-4 w-4 text-white/90" fill="currentColor" aria-hidden="true">
        <path d={HEART_PATH} />
      </svg>
    </span>
  );
}

interface CakePropsForScene {
  content: BirthdayCakeContent;
  onCompleted?: (chapterSlug: string) => boolean | void;
  onReturn?: () => void;
  isChapterCompleted?: boolean;
  ownerPreview?: boolean;
}

function CakeScene({
  content,
  onCompleted,
  onReturn,
  isChapterCompleted = false,
  ownerPreview = false,
}: CakePropsForScene) {
  // Read the preference after hydration so the server and client markup match.
  const reducedMotion = useHydratedReducedMotion();

  const [scene, setScene] = useState<Scene>("dream");
  const [wishText, setWishText] = useState("");
  const [wished, setWished] = useState(false);
  const [litIds, setLitIds] = useState<Set<string>>(() => new Set());
  const [smokeIds, setSmokeIds] = useState<string[]>([]);
  const [burstSeed, setBurstSeed] = useState(11);
  const [box, setBox] = useState<StageBox>({ w: 1200, h: 720, ox: 34, oy: 54, cw: 720, ch: 576 });

  const stageRef = useRef<HTMLDivElement>(null);
  const cakeRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const celebratedRef = useRef(false);
  const finaleScheduledRef = useRef(false);
  const completionSignalledRef = useRef(false);
  const autoReturnScheduledRef = useRef(false);
  const [completionError, setCompletionError] = useState<string | null>(null);

  const clearTimers = useCallback(() => {
    for (const timer of timers.current) window.clearTimeout(timer);
    timers.current = [];
  }, []);

  const later = useCallback((run: () => void, ms: number) => {
    const timer = window.setTimeout(run, ms);
    timers.current.push(timer);
  }, []);

  const measure = useCallback(() => {
    const stage = stageRef.current;
    const cake = cakeRef.current;
    if (!stage || !cake) return;
    const stageRect = stage.getBoundingClientRect();
    const cakeRect = cake.getBoundingClientRect();
    if (!stageRect.width || !stageRect.height) return;
    setBox({
      w: stageRect.width,
      h: stageRect.height,
      ox: ((cakeRect.left + cakeRect.width / 2 - stageRect.left) / stageRect.width) * 100,
      oy: ((cakeRect.top + cakeRect.height / 2 - stageRect.top) / stageRect.height) * 100,
      cw: cakeRect.width,
      ch: cakeRect.height,
    });
  }, []);

  useEffect(() => {
    const raf = window.requestAnimationFrame(measure);
    const resizeObserver = new ResizeObserver(measure);
    if (stageRef.current) resizeObserver.observe(stageRef.current);
    if (cakeRef.current) resizeObserver.observe(cakeRef.current);
    return () => {
      window.cancelAnimationFrame(raf);
      resizeObserver.disconnect();
    };
  }, [measure]);

  const scheduleFinale = useCallback(() => {
    if (finaleScheduledRef.current) return;
    finaleScheduledRef.current = true;
    later(() => setScene("finale"), 4400);
  }, [later]);

  const scheduleAutoReturn = useCallback(() => {
    if (autoReturnScheduledRef.current) return;
    autoReturnScheduledRef.current = true;
    later(() => onReturn?.(), 9400);
  }, [later, onReturn]);

  const celebrate = useCallback(() => {
    if (celebratedRef.current) return;
    celebratedRef.current = true;
    setWished(true);
    clearTimers();
    setBurstSeed((Date.now() % 100000) + 7);
    setScene("celebration");
    // Completion is owned by the celebration event. The ref guards against
    // repeat input paths, and isChapterCompleted guards re-entry.
    if (!isChapterCompleted && !completionSignalledRef.current) {
      completionSignalledRef.current = true;
      if (ownerPreview) {
        setCompletionError(null);
        // Owner preview never writes guest progression and never auto-returns.
        scheduleFinale();
      } else {
        const saved = onCompleted?.(CHAPTER_SLUG);
        if (saved === false) {
          completionSignalledRef.current = false;
          setCompletionError(
            "Could not save your birthday surprise. Please try again.",
          );
        } else {
          setCompletionError(null);
          // Let the burst breathe, then settle into the dedication.
          scheduleFinale();
          scheduleAutoReturn();
        }
      }
    } else {
      // Already completed or repeated input: still show the finale.
      scheduleFinale();
    }
  }, [
    clearTimers,
    isChapterCompleted,
    onCompleted,
    ownerPreview,
    scheduleAutoReturn,
    scheduleFinale,
  ]);

  const retryCompletion = useCallback(() => {
    if (ownerPreview) {
      setCompletionError(null);
      scheduleFinale();
      return;
    }
    if (isChapterCompleted) {
      setCompletionError(null);
      scheduleFinale();
      scheduleAutoReturn();
      return;
    }
    completionSignalledRef.current = false;
    autoReturnScheduledRef.current = false;
    const saved = onCompleted?.(CHAPTER_SLUG);
    if (saved === false) {
      completionSignalledRef.current = false;
      setCompletionError("Could not save your birthday surprise. Please try again.");
      return;
    }
    completionSignalledRef.current = true;
    setCompletionError(null);
    scheduleFinale();
    scheduleAutoReturn();
  }, [
    isChapterCompleted,
    onCompleted,
    ownerPreview,
    scheduleAutoReturn,
    scheduleFinale,
  ]);

  const runTimeline = useCallback(() => {
    clearTimers();
    celebratedRef.current = false;
    finaleScheduledRef.current = false;
    setWished(false);
    setWishText("");
    setLitIds(new Set());
    setSmokeIds([]);
    setScene("dream");
    later(() => {
      setScene("candles");
      setLitIds(new Set(ALL_CANDLE_IDS));
    }, 1200);
    later(() => setScene("wish"), 2800);
  }, [clearTimers, later]);

  useEffect(() => {
    const timer = window.setTimeout(runTimeline, 0);
    return () => window.clearTimeout(timer);
  }, [runTimeline]);

  useEffect(() => clearTimers, [clearTimers]);

  // The cake changes size and position between stages, so keep the burst centre fresh.
  useEffect(() => {
    const raf = window.requestAnimationFrame(measure);
    return () => window.cancelAnimationFrame(raf);
  }, [measure, scene]);

  const canBlow = scene === "candles" || scene === "wish";

  const blowOne = useCallback(
    (id: string) => {
      if (!canBlow || wished || !litIds.has(id)) return;
      const isFinalCandle = litIds.size === 1;
      setLitIds((previous) => {
        if (!previous.has(id)) return previous;
        const next = new Set(previous);
        next.delete(id);
        return next;
      });
      setSmokeIds((previous) => (previous.includes(id) ? previous : [...previous, id]));
      if (isFinalCandle) celebrate();
    },
    [canBlow, celebrate, litIds, wished],
  );

  const blowAll = useCallback(() => {
    if (!canBlow || wished) return;
    setSmokeIds((previous) => Array.from(new Set([...previous, ...ALL_CANDLE_IDS])));
    setLitIds(new Set());
    celebrate();
  }, [canBlow, celebrate, wished]);

  // Space blows out every candle. It stays out of the way of typing and of
  // focused controls, which handle their own keys.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== " " && event.key !== "Spacebar") return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON") return;
      if (!canBlow) return;
      event.preventDefault();
      blowAll();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [blowAll, canBlow]);

  const handleWishSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!wishText.trim() || wished) return;
    setSmokeIds((previous) => Array.from(new Set([...previous, ...ALL_CANDLE_IDS])));
    setLitIds(new Set());
    celebrate();
  };

  // All candle buttons share one click handler. Keyboard activation fires the
  // focused button. Pointer and touch input fire the nearest lit flame, so the
  // overlapping 44px targets on phones are never ambiguous.
  const handleCandleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    const button = target?.closest("button[data-candle-id]") as HTMLButtonElement | null;
    const buttonId = button?.dataset.candleId;
    if (!buttonId) return;
    if (event.detail === 0) {
      blowOne(buttonId);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = ((event.clientX - rect.left) / rect.width) * VIEW_W;
    const py = ((event.clientY - rect.top) / rect.height) * VIEW_H + VIEW_TOP;
    let nearest: string | null = null;
    let best = Infinity;
    for (const candle of CANDLES) {
      if (!litIds.has(candle.id)) continue;
      const dx = px - candle.x;
      const dy = py - candle.flameY;
      const distance = dx * dx + dy * dy;
      if (distance < best) {
        best = distance;
        nearest = candle.id;
      }
    }
    if (nearest) blowOne(nearest);
  };

  const candlesLit = litIds.size;
  const isFinaleScene = scene === "celebration" || scene === "finale";
  const savedWish = wishText.trim();

  const candleGuidance =
    candlesLit > 1
      ? `${candlesLit} candles still glowing.`
      : candlesLit === 1
        ? "One last flame."
        : "Every candle is out.";

  return (
    <section
      ref={stageRef}
      aria-label="Birthday Cake & Candles"
      className="relative isolate flex w-full flex-1 flex-col"
    >
      {/* Soft spotlight on the cake. It is drawn at stage level, outside the grid
          cell and the animated wrapper, so its glow is never clipped into a box. */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -z-10 -translate-x-1/2 -translate-y-1/2 rounded-full blur-2xl transition-opacity duration-700 ${
          isFinaleScene ? "opacity-100" : "opacity-88"
        }`}
        style={{
          left: `${box.ox}%`,
          top: `calc(${box.oy}% - ${(box.ch * 0.04).toFixed(1)}px)`,
          width: Math.round(box.cw * 1.62),
          height: Math.round(box.ch * 1.56),
          background: isFinaleScene
            ? "radial-gradient(circle, rgba(255,212,158,0.72) 0%, rgba(252,178,164,0.4) 44%, rgba(252,170,154,0) 74%)"
            : "radial-gradient(circle, rgba(255,235,212,0.68) 0%, rgba(250,192,202,0.36) 44%, rgba(250,190,199,0) 74%)",
        }}
      />

      <div className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 pb-8 pt-2 sm:gap-6 lg:grid lg:grid-cols-[minmax(0,1.32fr)_minmax(0,0.68fr)] lg:items-center lg:gap-12 lg:py-6">
        {/* the cake */}
        <motion.div
          ref={cakeRef}
          initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.94, y: 16 }}
          animate={{ opacity: 1, scale: isFinaleScene && !reducedMotion ? 1.03 : 1, y: 0 }}
          transition={{ duration: reducedMotion ? 0.3 : 1.15, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 mx-auto w-full max-w-[min(100%,560px)] lg:max-w-[720px]"
        >
          <CakeStage
            litIds={litIds}
            smokeIds={smokeIds}
            embers={isFinaleScene}
            reducedMotion={reducedMotion}
          />

          {/* one real button per candle, aligned to its flame */}
          <div className="absolute inset-0" onClick={handleCandleClick}>
            {CANDLES.map((candle) => {
              const lit = litIds.has(candle.id);
              return (
                <button
                  key={candle.id}
                  type="button"
                  data-candle-id={candle.id}
                  disabled={!lit || wished}
                  aria-label={
                    lit
                      ? `Blow out candle ${candle.index + 1} of ${CANDLES.length}`
                      : `Candle ${candle.index + 1} is out`
                  }
                  style={{
                    left: `${(candle.x / VIEW_W) * 100}%`,
                    top: `${((candle.flameY - VIEW_TOP) / VIEW_H) * 100}%`,
                  }}
                  className="absolute h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full transition-colors [touch-action:manipulation] focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 focus-visible:ring-offset-cream-50 disabled:cursor-default"
                />
              );
            })}
          </div>

          <p aria-live="polite" className="sr-only">
            {candleGuidance}
          </p>
        </motion.div>

        {/* copy for each stage, above the celebration so it stays readable */}
        <div className="relative z-30 mx-auto w-full max-w-[34rem] text-center lg:mx-0 lg:max-w-none lg:text-left">
          <AnimatePresence initial={false}>
            {scene === "dream" ? (
              <motion.div
                key="dream"
                initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={{ duration: 0.35 }}
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-rose-500">
                  {content.eyebrow}
                </p>
                <h2 className="mt-2 font-display text-[2.15rem] font-medium leading-[1.03] tracking-tight text-rose-600 sm:text-[2.9rem] lg:text-[3.4rem]">
                  {content.title}
                </h2>
                <span aria-hidden="true" className="mt-4 flex items-center justify-center gap-2 lg:justify-start">
                  <span className="h-px w-10 bg-gradient-to-r from-transparent to-rose-300" />
                  <span className="h-1.5 w-1.5 rotate-45 bg-rose-400" />
                  <span className="h-px w-10 bg-gradient-to-l from-transparent to-rose-300" />
                </span>
                <p className="mt-4 max-w-[30rem] font-sans text-sm leading-[1.75] text-rose-900/85 sm:text-base">
                  {content.intro}
                </p>
              </motion.div>
            ) : null}

            {scene === "candles" ? (
              <motion.div
                key="candles"
                initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={{ duration: 0.35 }}
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-rose-500">
                  {content.candleEyebrow}
                </p>
                <h2 className="mt-2 text-balance font-display text-[2.15rem] font-medium leading-[1.03] tracking-tight text-rose-600 sm:text-[2.9rem] lg:text-[3.4rem]">
                  {content.subtitle}
                </h2>
                <p className="mt-3 max-w-[30rem] font-sans text-sm leading-[1.75] text-rose-900/85 sm:text-base">
                  {content.candleLine}
                </p>
                <p className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-full border border-rose-300/50 bg-white/75 px-4 py-1.5 text-[13px] font-medium text-rose-600">
                  <Flame className="h-4 w-4" aria-hidden="true" />
                  {candleGuidance}
                </p>
              </motion.div>
            ) : null}

            {scene === "wish" ? (
              <motion.div
                key="wish"
                initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={{ duration: 0.35 }}
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-rose-500">
                  {content.wishEyebrow}
                </p>
                <h2 className="mt-2 font-display text-[2.15rem] font-medium leading-[1.03] tracking-tight text-rose-600 sm:text-[2.9rem] lg:text-[3.4rem]">
                  {content.wishPrompt} {content.lovedOneName}?
                </h2>

                <form onSubmit={handleWishSubmit} aria-label="Type your wish" className="mt-4 w-full">
                  <div className="mx-auto flex w-full max-w-md items-center gap-2 rounded-2xl border border-rose-200/90 bg-[#fffaf7]/95 p-2 shadow-[0_18px_38px_-30px_rgba(170,60,95,0.6)] backdrop-blur-sm lg:mx-0">
                    <input
                      type="text"
                      value={wishText}
                      onChange={(event) => setWishText(event.target.value)}
                      placeholder={content.wishPlaceholder}
                      aria-label="Your wish"
                      maxLength={120}
                      autoComplete="off"
                      className="min-w-0 flex-1 bg-transparent px-3 py-2 text-base text-ink-800 placeholder:text-rose-400/90 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={wished}
                      className="shrink-0 cursor-pointer rounded-xl bg-gradient-to-br from-rose-500 to-rose-600 px-4 py-2.5 text-[13px] font-semibold text-cream-50 shadow-[0_10px_22px_-12px_rgba(196,84,120,0.9)] transition hover:from-rose-600 hover:to-rose-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 disabled:cursor-default disabled:opacity-70"
                    >
                      {content.wishSubmitLabel}
                    </button>
                  </div>
                </form>

                <p className="mt-3 text-[13px] leading-relaxed text-rose-900/80 sm:text-sm">{content.blowHint}</p>
              </motion.div>
            ) : null}

            {scene === "celebration" ? (
              <motion.div
                key="celebration"
                initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: 0.3 }}
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-rose-500">
                  {content.celebrationEyebrow}
                </p>
                <h2 className="mt-2 font-display text-[2.6rem] font-medium leading-[0.98] tracking-tight text-rose-600 sm:text-[3.4rem] lg:text-[4rem]">
                  {content.celebrationTitle}
                </h2>
                <p className="mt-3 font-display text-xl font-medium leading-snug text-rose-700 sm:text-2xl">
                  {content.celebrationSubtitle}
                </p>
                <p className="mt-3 text-[15px] leading-relaxed text-rose-900/85 sm:text-base">
                  {content.celebrationLine}
                </p>
                {savedWish ? (
                  <p className="mt-4 max-w-[30rem] font-sans text-sm leading-[1.75] text-rose-700 sm:text-base">
                    {content.wishRevealPrefix}{" "}
                    <span className="text-rose-800">{savedWish}</span> {content.wishRevealSuffix}
                  </p>
                ) : null}
                {completionError ? (
                  <p
                    role="alert"
                    className="mt-4 max-w-[30rem] rounded-2xl border border-rose-400/25 bg-white/85 px-4 py-2.5 text-sm leading-relaxed text-rose-600"
                  >
                    {completionError}{" "}
                    <button
                      type="button"
                      onClick={retryCompletion}
                      className="font-medium underline"
                    >
                      Try again
                    </button>
                  </p>
                ) : null}
              </motion.div>
            ) : null}

            {scene === "finale" ? (
              <motion.div
                key="finale"
                initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-rose-500">
                  {content.finaleEyebrow}
                </p>
                <h2 className="mt-2 font-display text-[2.2rem] font-medium leading-[0.98] tracking-tight text-rose-600 sm:text-[3.3rem] lg:text-[3.9rem]">
                  {content.celebrationTitle}
                </h2>

                <p className="mt-2.5 font-display text-xl font-medium leading-snug text-rose-800 sm:mt-3 sm:text-2xl">
                  {content.finaleTitle}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-rose-900/85 sm:text-base">
                  {content.finaleLine}
                </p>

                {savedWish ? (
                  <div
                    className="relative mx-auto mt-4 w-full max-w-[26rem] overflow-hidden rounded-[1.35rem] border border-warm-300/55 px-4 pb-3 pt-4 text-left shadow-[0_28px_60px_-34px_rgba(150,70,95,0.55)] sm:mt-5 sm:px-6 sm:pt-5 lg:mx-0"
                    style={{
                      background: "linear-gradient(152deg,#fffdf8 0%,#fff6ec 46%,#fdeade 100%)",
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          "radial-gradient(120% 90% at 10% 0%, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0) 58%)",
                      }}
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-[7px] rounded-[1.05rem] border border-warm-300/40"
                    />
                    <div className="relative">
                      <div className="flex items-start gap-3">
                        <WaxSeal />
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-rose-500">
                            {content.wishKeptLabel}
                          </p>
                          <p className="mt-1.5 break-words font-display text-[1.15rem] font-medium leading-[1.55] text-rose-700 sm:mt-2 sm:text-[1.3rem] sm:leading-[1.6]">
                            {content.wishRevealPrefix}{" "}
                            <span className="text-rose-900">{savedWish}</span>{" "}
                            {content.wishRevealSuffix}
                          </p>
                        </div>
                      </div>
                      <p className="mt-1.5 text-right font-display text-[1.35rem] font-medium leading-tight text-rose-600 sm:mt-2 sm:text-[1.6rem]">
                        {content.finaleSignature}
                      </p>
                    </div>
                  </div>
                ) : null}

                {completionError ? (
                  <p
                    role="alert"
                    className="mt-4 max-w-[30rem] rounded-2xl border border-rose-400/25 bg-white/85 px-4 py-2.5 text-sm leading-relaxed text-rose-600"
                  >
                    {completionError}{" "}
                    <button
                      type="button"
                      onClick={retryCompletion}
                      className="font-medium underline"
                    >
                      Try again
                    </button>
                  </p>
                ) : null}

                <div className="mt-4 flex flex-wrap items-center justify-center gap-3 sm:mt-5 lg:justify-start">
                  <button
                    type="button"
                    onClick={runTimeline}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-rose-400/45 bg-white/85 px-5 py-2.5 text-sm font-semibold text-rose-700 shadow-[0_14px_30px_-22px_rgba(159,59,92,0.8)] transition hover:border-rose-400/80 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    {content.replayLabel}
                  </button>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>

      {/* warm amber wash that keeps the finale cake glowing, centred on the cake */}
      {isFinaleScene ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[5]"
          style={{
            background: `radial-gradient(ellipse 64% 58% at ${box.ox}% ${box.oy}%, rgba(255,184,118,0.32) 0%, rgba(255,160,132,0.15) 46%, rgba(255,160,132,0) 74%)`,
          }}
        />
      ) : null}

      {isFinaleScene ? (
        <CelebrationOverlay box={box} seed={burstSeed} reducedMotion={reducedMotion} finale={scene === "finale"} />
      ) : null}
    </section>
  );
}

export default function BirthdayCakeExperience({
  content,
  onCompleted,
  onReturn,
  isChapterCompleted = false,
  ownerPreview = false,
}: {
  content?: BirthdayCakeContent;
  onCompleted?: (chapterSlug: string) => boolean | void;
  onReturn?: () => void;
  isChapterCompleted?: boolean;
  ownerPreview?: boolean;
}) {
  return (
    <CakeScene
      content={content ?? BIRTHDAY_CAKE_CONTENT}
      onCompleted={onCompleted}
      onReturn={onReturn}
      isChapterCompleted={isChapterCompleted}
      ownerPreview={ownerPreview}
    />
  );
}
