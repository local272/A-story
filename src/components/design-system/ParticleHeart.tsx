"use client";

import { useSyncExternalStore } from "react";
import { motion, useReducedMotion } from "framer-motion";

const COUNT = 90;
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

function createParticles() {
  return Array.from({ length: COUNT }, (_, i) => {
    const t = (i / COUNT) * Math.PI * 2;
    const scale = 0.48 + ((i * 17) % 50) / 100;

    const hx = 16 * Math.pow(Math.sin(t), 3);
    const hy =
      13 * Math.cos(t) -
      5 * Math.cos(2 * t) -
      2 * Math.cos(3 * t) -
      Math.cos(4 * t);

    const angle = i * 2.399;
    const distance = 45 + ((i * 13) % 65);

    return {
      id: i,
      x: Number((100 + hx * scale * 3.1).toFixed(6)),
      y: Number((105 - hy * scale * 3.1).toFixed(6)),
      startX: Number((100 + Math.cos(angle) * distance).toFixed(6)),
      startY: Number((105 + Math.sin(angle) * distance).toFixed(6)),
      radius: 0.8 + (i % 4) * 0.35,
      delay: (i % 30) * 0.025,
    };
  });
}

const particles = createParticles();

export default function ParticleHeart() {
  const reducedMotion = useHydratedReducedMotion();

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[360px]">
      <div className="absolute inset-[20%] rounded-full bg-red-500/20 blur-3xl" />

      <svg
        viewBox="0 0 200 210"
        className="relative h-full w-full overflow-visible"
        aria-label="A glowing heart formed from red particles"
        role="img"
      >
        <defs>
          <radialGradient id="heartGlow">
            <stop offset="0%" stopColor="#ff7777" />
            <stop offset="100%" stopColor="#c00020" />
          </radialGradient>
        </defs>

        {particles.map((p) => (
          <motion.circle
            key={p.id}
            r={p.radius}
            fill={p.id % 4 === 0 ? "#ffaaaa" : "#ff263f"}
            initial={{
              cx: reducedMotion ? p.x : p.startX,
              cy: reducedMotion ? p.y : p.startY,
              opacity: reducedMotion ? 0.9 : 0,
              scale: 0.2,
            }}
            animate={{
              cx: p.x,
              cy: p.y,
              opacity: [0, 0.9, 1, 0.85],
              scale: [0.2, 1.2, 1, 1.08],
            }}
            transition={
              reducedMotion
                ? { duration: 0 }
                : {
                    duration: 1.8,
                    delay: p.delay,
                    ease: "easeOut",
                  }
            }
          />
        ))}

        <motion.path
          d="M100 169 C82 151 30 115 40 76 C49 39 89 45 100 75 C111 45 151 39 160 76 C170 115 118 151 100 169Z"
          fill="none"
          stroke="url(#heartGlow)"
          strokeWidth="1.2"
          animate={
            reducedMotion
              ? { opacity: 1 }
              : { opacity: [0.25, 0.9, 0.45, 0.9] }
          }
          transition={{
            duration: 2.5,
            repeat: reducedMotion ? 0 : Infinity,
            ease: "easeInOut",
          }}
        />
      </svg>
    </div>
  );
}
