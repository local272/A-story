"use client";

import { motion } from "framer-motion";

export type FlowerSpecies = "rose" | "sakura" | "peony" | "anemone" | "bud";

export interface FlowerPalette {
  outer: string;
  inner: string;
  accent: string;
  center: string;
  stroke: string;
}

export const FLOWER_PALETTES: Record<string, FlowerPalette> = {
  blush: {
    outer: "#fbd6e3",
    inner: "#f5a9c4",
    accent: "#fff4f7",
    center: "#e384a2",
    stroke: "rgba(210, 110, 145, 0.35)",
  },
  rose: {
    outer: "#f5b3c8",
    inner: "#e07a9a",
    accent: "#fde8ef",
    center: "#b84a6d",
    stroke: "rgba(184, 74, 109, 0.35)",
  },
  peach: {
    outer: "#fde0ce",
    inner: "#f5b799",
    accent: "#fff8f3",
    center: "#d98468",
    stroke: "rgba(217, 132, 104, 0.35)",
  },
  cream: {
    outer: "#fff7f2",
    inner: "#f9dce4",
    accent: "#ffffff",
    center: "#e6a59e",
    stroke: "rgba(215, 145, 160, 0.32)",
  },
  lavender: {
    outer: "#f2dcf2",
    inner: "#dfb4e0",
    accent: "#fcf5fc",
    center: "#b97cb9",
    stroke: "rgba(185, 124, 185, 0.32)",
  },
  coral: {
    outer: "#f27d63",
    inner: "#d44d34",
    accent: "#fde2da",
    center: "#5c271d",
    stroke: "rgba(180, 62, 42, 0.35)",
  },
  sage: {
    outer: "#a8d5be",
    inner: "#6ea88c",
    accent: "#e8f6ee",
    center: "#3f6e58",
    stroke: "rgba(75, 130, 102, 0.32)",
  },
  sky: {
    outer: "#8dbef0",
    inner: "#4e86c4",
    accent: "#e8f3fe",
    center: "#2c4c75",
    stroke: "rgba(62, 114, 173, 0.32)",
  },
  butter: {
    outer: "#fbe394",
    inner: "#ebbd4b",
    accent: "#fff9e6",
    center: "#9e7020",
    stroke: "rgba(186, 140, 44, 0.32)",
  },
  lilac: {
    outer: "#cca8eb",
    inner: "#9568c4",
    accent: "#f5edfc",
    center: "#57387a",
    stroke: "rgba(128, 86, 173, 0.32)",
  },
};

interface FlowerGraphicProps {
  species: FlowerSpecies;
  palette: FlowerPalette;
  isActivated: boolean;
  autoBloomed?: boolean;
}

export function FlowerGraphic({
  species,
  palette,
  isActivated,
  autoBloomed = false,
}: FlowerGraphicProps) {
  const bloomed = isActivated || autoBloomed;

  if (species === "sakura") {
    const angles = [0, 72, 144, 216, 288];
    return (
      <svg viewBox="0 0 120 120" className="h-full w-full overflow-visible">
        {/* Soft leaves */}
        <path
          d="M84 82 C98 78, 106 90, 96 100 C88 106, 78 96, 84 82 Z"
          fill="#cde0cf"
          fillOpacity="0.7"
        />
        {angles.map((angle, i) => (
          <motion.g
            key={angle}
            style={{ transformOrigin: "60px 60px" }}
            animate={{
              scale: isActivated ? 1.12 : 1,
              rotate: isActivated ? angle + (i % 2 === 0 ? 6 : -6) : angle,
            }}
            transition={{ type: "spring", stiffness: 220, damping: 16 }}
          >
            {/* Notched cherry blossom petal */}
            <path
              d="M60 58 C46 42, 42 22, 54 14 C57 18, 60 22, 60 22 C60 22, 63 18, 66 14 C78 22, 74 42, 60 58 Z"
              fill={i % 2 === 0 ? palette.outer : palette.accent}
              stroke={palette.stroke}
              strokeWidth="1"
            />
            <path
              d="M60 54 C56 42, 56 32, 58 26"
              stroke={palette.inner}
              strokeWidth="0.9"
              strokeLinecap="round"
              opacity="0.65"
            />
          </motion.g>
        ))}
        {/* Stamen crown */}
        <circle cx="60" cy="60" r="8" fill={palette.inner} opacity="0.85" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <g key={a} transform={`rotate(${a} 60 60)`}>
            <line
              x1="60"
              y1="60"
              x2="60"
              y2="48"
              stroke={palette.center}
              strokeWidth="0.9"
              opacity="0.75"
            />
            <circle cx="60" cy="47" r="1.6" fill="#fbe0cc" />
          </g>
        ))}
        <circle cx="60" cy="60" r="4.2" fill={palette.center} />
      </svg>
    );
  }

  if (species === "rose") {
    const outerAngles = [0, 60, 120, 180, 240, 300];
    const innerAngles = [30, 102, 174, 246, 318];
    return (
      <svg viewBox="0 0 120 120" className="h-full w-full overflow-visible">
        <path
          d="M28 84 C14 78, 12 94, 24 100 C32 104, 38 92, 28 84 Z"
          fill="#c9dccb"
          fillOpacity="0.72"
        />
        <path
          d="M90 34 C104 24, 108 40, 96 48 C88 52, 82 42, 90 34 Z"
          fill="#c9dccb"
          fillOpacity="0.65"
        />
        {/* Outer ruffled petals */}
        {outerAngles.map((angle, i) => (
          <motion.path
            key={`o-${angle}`}
            d="M60 58 C42 48, 36 24, 54 15 C60 12, 66 12, 72 18 C82 28, 76 48, 60 58 Z"
            fill={i % 2 === 0 ? palette.outer : palette.accent}
            stroke={palette.stroke}
            strokeWidth="1"
            style={{ transformOrigin: "60px 60px" }}
            animate={{
              rotate: isActivated ? angle + 8 : angle,
              scale: isActivated ? 1.14 : 1,
            }}
            transition={{ type: "spring", stiffness: 200, damping: 15 }}
          />
        ))}
        {/* Mid layered petals */}
        {innerAngles.map((angle) => (
          <motion.path
            key={`m-${angle}`}
            d="M60 58 C48 50, 44 33, 56 26 C64 22, 74 30, 72 44 C70 52, 65 56, 60 58 Z"
            fill={palette.inner}
            fillOpacity="0.88"
            stroke={palette.stroke}
            strokeWidth="0.9"
            style={{ transformOrigin: "60px 60px" }}
            animate={{
              rotate: isActivated ? angle - 10 : angle,
              scale: isActivated ? 1.08 : 1,
            }}
            transition={{ type: "spring", stiffness: 220, damping: 16 }}
          />
        ))}
        {/* Spiraled rose heart */}
        <circle cx="60" cy="60" r="10.5" fill={palette.center} opacity="0.9" />
        <path
          d="M55 59 C56 54, 64 54, 65 59 C66 64, 58 66, 56 62 C55 60, 58 57, 61 58"
          fill="none"
          stroke="#fff6f8"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (species === "peony") {
    const ring1 = [0, 45, 90, 135, 180, 225, 270, 315];
    const ring2 = [22, 82, 142, 202, 262, 322];
    return (
      <svg viewBox="0 0 120 120" className="h-full w-full overflow-visible">
        {ring1.map((angle, i) => (
          <motion.path
            key={`p1-${angle}`}
            d="M60 60 C44 46, 40 22, 56 14 C64 11, 74 17, 74 30 C74 44, 66 54, 60 60 Z"
            fill={i % 2 === 0 ? palette.outer : palette.accent}
            stroke={palette.stroke}
            strokeWidth="0.95"
            style={{ transformOrigin: "60px 60px" }}
            animate={{
              rotate: isActivated ? angle + 10 : angle,
              scale: isActivated ? 1.13 : 1,
            }}
            transition={{ type: "spring", stiffness: 210, damping: 16 }}
          />
        ))}
        {ring2.map((angle) => (
          <motion.path
            key={`p2-${angle}`}
            d="M60 60 C49 50, 47 32, 58 26 C67 22, 73 34, 69 47 C67 54, 63 57, 60 60 Z"
            fill={palette.inner}
            fillOpacity="0.82"
            stroke={palette.stroke}
            strokeWidth="0.85"
            style={{ transformOrigin: "60px 60px" }}
            animate={{
              rotate: isActivated ? angle - 8 : angle,
              scale: isActivated ? 1.07 : 1,
            }}
            transition={{ type: "spring", stiffness: 220, damping: 16 }}
          />
        ))}
        <circle cx="60" cy="60" r="9" fill="#fbe0cc" />
        <circle cx="60" cy="60" r="5" fill={palette.center} opacity="0.85" />
      </svg>
    );
  }

  if (species === "anemone") {
    const petals = [0, 51.4, 102.8, 154.2, 205.6, 257, 308.4];
    return (
      <svg viewBox="0 0 120 120" className="h-full w-full overflow-visible">
        {petals.map((angle, i) => (
          <motion.path
            key={angle}
            d="M60 58 C46 42, 46 20, 60 12 C74 20, 74 42, 60 58 Z"
            fill={i % 2 === 0 ? palette.outer : palette.inner}
            fillOpacity="0.9"
            stroke={palette.stroke}
            strokeWidth="1"
            style={{ transformOrigin: "60px 60px" }}
            animate={{
              rotate: isActivated ? angle + 6 : angle,
              scale: isActivated ? 1.12 : 1,
            }}
            transition={{ type: "spring", stiffness: 230, damping: 15 }}
          />
        ))}
        <circle cx="60" cy="60" r="12" fill={palette.center} opacity="0.9" />
        <circle
          cx="60"
          cy="60"
          r="15.5"
          fill="none"
          stroke="#fff7f2"
          strokeWidth="1.6"
          strokeDasharray="2 3.2"
        />
        <circle cx="60" cy="60" r="5.5" fill="#fbe0cc" />
      </svg>
    );
  }

  // "bud": slowly blooms from a furled bud into an open blossom
  const budAngles = bloomed ? [0, 60, 120, 180, 240, 300] : [-12, 0, 12, -6, 6, 0];
  return (
    <svg viewBox="0 0 120 120" className="h-full w-full overflow-visible">
      {/* Stem & calyx leaves */}
      <path
        d="M60 72 C58 88, 60 100, 62 110"
        stroke="#9bb89f"
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M60 88 C46 82, 40 90, 48 96 C54 100, 60 94, 60 88 Z"
        fill="#bdd4bf"
      />
      {budAngles.map((angle, idx) => (
        <motion.path
          key={idx}
          d="M60 62 C48 48, 48 26, 60 16 C72 26, 72 48, 60 62 Z"
          fill={idx % 2 === 0 ? palette.outer : palette.inner}
          stroke={palette.stroke}
          strokeWidth="1"
          style={{ transformOrigin: "60px 62px" }}
          animate={{
            rotate: angle,
            scale: bloomed ? (isActivated ? 1.14 : 1) : 0.78,
          }}
          transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
        />
      ))}
      <motion.circle
        cx="60"
        cy="60"
        r="7"
        fill={palette.center}
        animate={{ scale: bloomed ? 1 : 0.4, opacity: bloomed ? 0.95 : 0.4 }}
        transition={{ duration: 1.1 }}
      />
    </svg>
  );
}
