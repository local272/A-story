"use client";

import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import {
  HeartBurst,
  type BurstInstance,
} from "@/components/design-system/HeartBurst";
import type {
  HiddenBloomAnimation,
  HiddenDiscovery,
} from "@/lib/garden/types";

interface GardenHiddenBloomProps {
  discovery: HiddenDiscovery;
  isDiscovered: boolean;
  onDiscover: (discovery: HiddenDiscovery) => void;
}

function getTapAnimation(kind: HiddenBloomAnimation) {
  switch (kind) {
    case "petal-twirl":
      return { scale: 1.28, rotate: 180 };
    case "gentle-hop":
      return { scale: 1.22, y: -14, rotate: -14 };
    case "sunbeam-bloom":
      return { scale: 1.32, rotate: 24 };
    case "sway-flutter":
      return { scale: 1.24, rotate: [0, -20, 20, -10, 0] };
  }
}

export function GardenHiddenBloom({
  discovery,
  isDiscovered,
  onDiscover,
}: GardenHiddenBloomProps) {
  const [animating, setAnimating] = useState(false);
  const [showWhisper, setShowWhisper] = useState(false);
  const [bursts, setBursts] = useState<BurstInstance[]>([]);
  const burstId = useRef(0);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      for (const id of timersRef.current) {
        window.clearTimeout(id);
      }
      timersRef.current = [];
    };
  }, []);

  const handleTap = useCallback(() => {
    onDiscover(discovery);
    setAnimating(true);
    setShowWhisper((prev) => !prev || !isDiscovered);

    const id = ++burstId.current;
    setBursts((prev) => [...prev.slice(-3), { id, x: 50, y: 50 }]);

    const tAnim = window.setTimeout(() => {
      setAnimating(false);
    }, 650);

    const tBurst = window.setTimeout(() => {
      setBursts((prev) => prev.filter((b) => b.id !== id));
    }, 950);

    timersRef.current.push(tAnim, tBurst);
  }, [discovery, isDiscovered, onDiscover]);

  const idleDriftStyle = {
    "--drift-duration": "5.5s",
    "--drift-x": "0px",
    "--drift-rot": "3deg",
  } as CSSProperties;

  return (
    <div className="relative inline-flex flex-col items-center">
      <div className="relative">
        {bursts.length > 0 ? <HeartBurst bursts={bursts} /> : null}

        <div style={idleDriftStyle} className={animating ? "" : "ambient-drift"}>
          <motion.button
            type="button"
            onClick={handleTap}
            aria-label={`Touch ${discovery.label}`}
            aria-expanded={showWhisper}
            animate={animating ? getTapAnimation(discovery.animation) : undefined}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            whileHover={{ scale: 1.14 }}
            whileTap={{ scale: 0.9 }}
            className="relative flex h-12 w-12 cursor-pointer items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
          >
            {isDiscovered ? (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full bg-blush-200/70 blur-md"
              />
            ) : null}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={discovery.flowerSrc}
              alt=""
              width={40}
              height={40}
              decoding="async"
              draggable={false}
              className="relative h-10 w-10 select-none object-contain"
            />
          </motion.button>
        </div>
      </div>

      <AnimatePresence>
        {showWhisper ? (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.96 }}
            transition={{ duration: 0.25 }}
            className="pointer-events-auto absolute top-13 z-30 w-52 rounded-2xl border border-rose-400/25 bg-white/92 px-3.5 py-2.5 text-center text-xs leading-relaxed text-ink-700 shadow-[0_12px_28px_-10px_rgba(159,59,92,0.28)] backdrop-blur-md"
          >
            <span className="mb-1 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-rose-500">
              <Sparkles className="h-3 w-3" />
              Hidden Bloom
            </span>
            <p>{discovery.whisper}</p>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
