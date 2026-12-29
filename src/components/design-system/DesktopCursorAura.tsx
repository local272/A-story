"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";

export function DesktopCursorAura() {
  const prefersReduced = useReducedMotion();
  const [enabled, setEnabled] = useState(false);
  const enabledRef = useRef(false);

  const cursorX = useMotionValue(-200);
  const cursorY = useMotionValue(-200);

  const smoothX = useSpring(cursorX, { stiffness: 220, damping: 28, mass: 0.4 });
  const smoothY = useSpring(cursorY, { stiffness: 220, damping: 28, mass: 0.4 });

  useEffect(() => {
    if (prefersReduced) {
      return;
    }

    const media = window.matchMedia("(pointer: fine) and (hover: hover)");
    if (!media.matches) {
      return;
    }

    const handleMove = (event: PointerEvent) => {
      cursorX.set(event.clientX);
      cursorY.set(event.clientY);
      if (!enabledRef.current) {
        enabledRef.current = true;
        setEnabled(true);
      }
    };

    const handleLeave = () => {
      if (enabledRef.current) {
        enabledRef.current = false;
        setEnabled(false);
      }
    };

    window.addEventListener("pointermove", handleMove, { passive: true });
    document.addEventListener("mouseleave", handleLeave);

    return () => {
      window.removeEventListener("pointermove", handleMove);
      document.removeEventListener("mouseleave", handleLeave);
    };
  }, [cursorX, cursorY, prefersReduced]);

  if (!enabled || prefersReduced) {
    return null;
  }

  return (
    <motion.div
      aria-hidden="true"
      style={{
        x: smoothX,
        y: smoothY,
        translateX: "-50%",
        translateY: "-50%",
      }}
      className="pointer-events-none fixed left-0 top-0 z-50 h-28 w-28 rounded-full bg-[radial-gradient(circle,rgba(243,173,197,0.28)_0%,rgba(251,224,204,0.14)_45%,transparent_72%)] blur-md"
    />
  );
}
