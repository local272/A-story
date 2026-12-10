"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

const FLOWER_SRCS = [
  "/flowers/flower-01.png",
  "/flowers/flower-02.png",
  "/flowers/flower-03.png",
  "/flowers/flower-04.png",
  "/flowers/flower-05.png",
  "/flowers/flower-06.png",
  "/flowers/flower-07.png",
  "/flowers/flower-08.png",
  "/flowers/flower-09.png",
] as const;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface FlowerPlacement {
  id: number;
  src: string;
  x: number;
  y: number;
  startX: number;
  startY: number;
  size: number;
  rotate: number;
  delay: number;
}

interface CollageLayout {
  flowers: FlowerPlacement[];
  maxFinishSec: number;
  allowBlur: boolean;
}

function buildCollageLayout(
  W: number,
  H: number,
  origin?: { x: number; y: number },
): CollageLayout {
  const rand = mulberry32(20270103);
  const s = Math.min(280, Math.max(100, 0.14 * Math.max(W, H)));
  const spacing = 0.8 * s;
  const jitter = 0.25 * s;

  const O = origin ?? { x: 0.08 * W, y: 0.9 * H };

  const raw: Array<{
    x: number;
    y: number;
    size: number;
    rotate: number;
    speciesIdx: number;
  }> = [];

  const cols = Math.max(1, Math.floor((W + s) / spacing) + 1);
  let rowIdx = 0;

  for (let y = -0.5 * s; y <= H + 0.5 * s; y += spacing) {
    let colIdx = 0;
    for (let x = -0.5 * s; x <= W + 0.5 * s; x += spacing) {
      const jx = (rand() * 2 - 1) * jitter;
      const jy = (rand() * 2 - 1) * jitter;
      const mult = 0.85 + rand() * 0.45; // 0.85..1.30
      const speciesIdx = (rowIdx * 4 + colIdx * 3) % FLOWER_SRCS.length;

      raw.push({
        x: x + jx,
        y: y + jy,
        size: s * mult,
        rotate: (rand() * 2 - 1) * 40,
        speciesIdx,
      });
      colIdx++;
    }
    rowIdx++;
  }

  // Add ~12 smaller filler flowers (0.5 * s) to close any small gaps
  const fillerCount = Math.min(12, Math.max(0, 80 - raw.length));
  for (let i = 0; i < fillerCount; i++) {
    raw.push({
      x: rand() * W,
      y: rand() * H,
      size: 0.5 * s,
      rotate: (rand() * 2 - 1) * 40,
      speciesIdx: (i * 5 + cols) % FLOWER_SRCS.length,
    });
  }

  // Cap at 80 flowers
  const capped = raw.slice(0, 80);

  // Shuffle for organic stacking order
  for (let i = capped.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = capped[i];
    capped[i] = capped[j];
    capped[j] = tmp;
  }

  let maxDist = 1;
  for (const item of capped) {
    const d = Math.hypot(item.x - O.x, item.y - O.y);
    if (d > maxDist) maxDist = d;
  }

  let maxDelay = 0;
  const flowers: FlowerPlacement[] = capped.map((item, idx) => {
    const dist = Math.hypot(item.x - O.x, item.y - O.y);
    const delay = (dist / maxDist) * 1.2 + rand() * 0.08;
    if (delay > maxDelay) maxDelay = delay;

    return {
      id: idx,
      src: FLOWER_SRCS[item.speciesIdx],
      x: item.x,
      y: item.y,
      startX: item.x + (O.x - item.x) * 0.6,
      startY: item.y + (O.y - item.y) * 0.6,
      size: item.size,
      rotate: item.rotate,
      delay,
    };
  });

  const allowBlur =
    typeof navigator !== "undefined" &&
    typeof navigator.hardwareConcurrency === "number" &&
    navigator.hardwareConcurrency > 4;

  return {
    flowers,
    maxFinishSec: maxDelay + 0.55,
    allowBlur,
  };
}

export interface FloralTakeoverOverlayProps {
  active: boolean;
  origin?: { x: number; y: number };
  onCovered: () => void;
  onFinished: () => void;
}

export function FloralTakeoverOverlay({
  active,
  origin,
  onCovered,
  onFinished,
}: FloralTakeoverOverlayProps) {
  if (!active) {
    return null;
  }

  return (
    <FloralTakeoverSequence
      origin={origin}
      onCovered={onCovered}
      onFinished={onFinished}
    />
  );
}

function FloralTakeoverSequence({
  origin,
  onCovered,
  onFinished,
}: Omit<FloralTakeoverOverlayProps, "active">) {
  const prefersReduced = useReducedMotion();
  const [layout, setLayout] = useState<CollageLayout | null>(null);
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState<"expanding" | "holding" | "dissolving">(
    "expanding",
  );

  // Compute deterministic layout once on mount & preload/decode all 9 PNGs
  useEffect(() => {
    let cancelled = false;
    const computed = buildCollageLayout(
      window.innerWidth,
      window.innerHeight,
      origin,
    );

    const preloadAll = Promise.all(
      FLOWER_SRCS.map(
        (src) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.src = src;
            if (typeof img.decode === "function") {
              img.decode().then(resolve).catch(resolve);
            } else {
              img.onload = () => resolve();
              img.onerror = () => resolve();
            }
          }),
      ),
    );

    preloadAll.then(() => {
      if (cancelled) return;
      setLayout(computed);
      setReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, [origin]);

  useEffect(() => {
    if (!ready || !layout) return;

    const coverMs = prefersReduced
      ? 300
      : Math.round(layout.maxFinishSec * 1000);
    const holdMs = prefersReduced ? 650 : coverMs + 1000;
    const endMs = prefersReduced ? 950 : holdMs + 900;

    const tCover = window.setTimeout(() => {
      setPhase("holding");
      onCovered();
    }, coverMs);

    const tDissolve = window.setTimeout(() => {
      setPhase("dissolving");
    }, holdMs);

    const tEnd = window.setTimeout(() => {
      onFinished();
    }, endMs);

    return () => {
      window.clearTimeout(tCover);
      window.clearTimeout(tDissolve);
      window.clearTimeout(tEnd);
    };
  }, [ready, layout, onCovered, onFinished, prefersReduced]);

  if (!ready || !layout) {
    return null;
  }

  const isAnimating = phase === "expanding" || phase === "dissolving";

  return (
    <motion.div
      aria-hidden="true"
      initial={prefersReduced ? { opacity: 0 } : { opacity: 1, scale: 1 }}
      animate={
        prefersReduced
          ? { opacity: phase === "dissolving" ? 0 : 1 }
          : phase === "dissolving"
            ? {
                opacity: 0,
                scale: 1.05,
                filter: layout.allowBlur ? "blur(8px)" : "blur(0px)",
              }
            : { opacity: 1, scale: 1, filter: "blur(0px)" }
      }
      transition={{
        duration: prefersReduced ? 0.3 : phase === "dissolving" ? 0.9 : 0.2,
        ease: "easeInOut",
      }}
      style={{ willChange: isAnimating ? "transform, opacity" : "auto" }}
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden bg-[linear-gradient(135deg,#fff8f3_0%,#fde4ec_52%,#f8c8d8_100%)]"
    >
      {layout.flowers.map((flower) => (
        <motion.img
          key={flower.id}
          src={flower.src}
          alt=""
          decoding="async"
          draggable={false}
          style={{
            width: flower.size,
            height: flower.size,
            left: 0,
            top: 0,
            marginLeft: -flower.size / 2,
            marginTop: -flower.size / 2,
            willChange: phase === "expanding" ? "transform, opacity" : "auto",
          }}
          initial={
            prefersReduced
              ? {
                  x: flower.x,
                  y: flower.y,
                  scale: 1,
                  rotate: flower.rotate,
                  opacity: 1,
                }
              : {
                  x: flower.startX,
                  y: flower.startY,
                  scale: 0.15,
                  rotate: flower.rotate - 18,
                  opacity: 0,
                }
          }
          animate={{
            x: flower.x,
            y: flower.y,
            scale: 1,
            rotate: flower.rotate,
            opacity: 1,
          }}
          transition={
            prefersReduced
              ? { duration: 0.3 }
              : {
                  duration: 0.55,
                  delay: flower.delay,
                  ease: [0.22, 1.15, 0.36, 1],
                }
          }
          className="absolute select-none object-contain"
        />
      ))}
    </motion.div>
  );
}
