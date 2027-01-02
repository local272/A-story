"use client";

import { useEffect, useRef } from "react";

interface MultilingualRoseCanvasProps {
  prefersReduced: boolean;
  onStageChange?: (stage: RoseStage) => void;
}

export type RoseStage = "bud" | "stem" | "bloom" | "read" | "love";

const SPOTLIGHT_PHRASES: ReadonlyArray<{ lang: string; text: string }> = [
  { lang: "Tamil", text: "நான் உன்னை காதலிக்கிறேன்" },
  { lang: "Hindi", text: "मैं तुमसे प्यार करता हूँ" },
  { lang: "Korean", text: "사랑해" },
  { lang: "Arabic", text: "أحبك" },
  { lang: "French", text: "Je t'aime" },
];

const PETAL_PHRASES = [
  "I love you",
  "Je t'aime",
  "사랑해",
  "أحبك",
  "Te amo",
  "Ti amo",
  "愛してる",
  "Ich liebe dich",
];

function getStageForTime(t: number): RoseStage {
  if (t < 2.0) return "bud";
  if (t < 4.0) return "stem";
  if (t < 7.2) return "bloom";
  if (t < 11.2) return "read";
  return "love";
}

export function MultilingualRoseCanvas({
  prefersReduced,
  onStageChange,
}: MultilingualRoseCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastStageRef = useRef<RoseStage>("bud");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = prefersReduced ? 12.0 : 0;

    const resize = () => {
      const parent = canvas.parentElement;
      const cssW = parent ? parent.clientWidth : window.innerWidth;
      const cssH = parent ? parent.clientHeight : window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(1, Math.floor(cssW * dpr));
      const targetH = Math.max(1, Math.floor(cssH * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w: cssW, h: cssH };
    };
    resize();

    const render = (now: number) => {
      const { w, h } = resize();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      if (!prefersReduced) {
        elapsed += dt;
      }

      const stage = getStageForTime(elapsed);
      if (stage !== lastStageRef.current) {
        lastStageRef.current = stage;
        onStageChange?.(stage);
      }

      const cx = w / 2;
      const roseY = h * 0.38;

      const bg = ctx.createRadialGradient(cx, roseY, 20, cx, roseY, Math.max(w, h) * 0.75);
      bg.addColorStop(0, "#2d1421");
      bg.addColorStop(1, "#12080e");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const scale = Math.min(w, h) / 420;

      // Stem & twin leaves (appear in stem+)
      if (elapsed >= 2.0) {
        const stemProgress = Math.min(1, (elapsed - 2.0) / 1.8);
        ctx.font = "600 10px monospace";
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(129, 199, 132, 0.72)";
        const stemSteps = Math.floor(14 * stemProgress);
        for (let i = 0; i < stemSteps; i++) {
          ctx.fillText("love", cx + Math.sin(i * 0.3) * 3, roseY + 34 + i * 11 * scale);
        }
        if (stemProgress > 0.55) {
          ctx.fillText("i love you", cx - 38 * scale, roseY + 92 * scale);
          ctx.fillText("je t'aime", cx + 38 * scale, roseY + 114 * scale);
        }
      }

      // Concentric typographic rose petals (bud -> bloom -> orbit)
      const openFactor = elapsed < 4.0 ? 0.38 : Math.min(1.0, 0.38 + ((elapsed - 4.0) / 3.0) * 0.62);
      const orbitSpin = elapsed * 0.35;
      ctx.font = "600 10px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const rings = 7;
      for (let r = 0; r < rings; r++) {
        const ringT = r / (rings - 1);
        const radius = (14 + r * 14) * scale * openFactor;
        const count = 6 + r * 3;
        for (let i = 0; i < count; i++) {
          const ang = (i / count) * Math.PI * 2 + orbitSpin * (r % 2 === 0 ? 1 : -0.6);
          const px = cx + Math.cos(ang) * radius;
          const py = roseY + Math.sin(ang) * radius * 0.72 - (1 - ringT) * 8 * scale;
          const alpha = 0.42 + 0.45 * (1 - ringT * 0.4);
          ctx.fillStyle =
            r % 2 === 0
              ? `rgba(244, 143, 177, ${alpha.toFixed(2)})`
              : `rgba(255, 228, 236, ${(alpha * 0.9).toFixed(2)})`;
          ctx.fillText(PETAL_PHRASES[(i + r) % PETAL_PHRASES.length], px, py);
        }
      }

      // Language spotlight during read stage (7.2s - 11.2s)
      if (elapsed >= 7.2 && elapsed < 11.2) {
        const idx = Math.min(
          SPOTLIGHT_PHRASES.length - 1,
          Math.floor(((elapsed - 7.2) / 4.0) * SPOTLIGHT_PHRASES.length),
        );
        const spotlight = SPOTLIGHT_PHRASES[idx];
        ctx.fillStyle = "rgba(255, 241, 235, 0.95)";
        ctx.font = "600 22px serif";
        ctx.fillText(spotlight.text, cx, roseY + 150 * scale);
        ctx.fillStyle = "rgba(244, 179, 200, 0.85)";
        ctx.font = "600 11px sans-serif";
        ctx.fillText(spotlight.lang.toUpperCase(), cx, roseY + 174 * scale);
      }

      // Hero quote in love stage (11.2s+)
      if (elapsed >= 11.2) {
        ctx.fillStyle = "rgba(255, 241, 235, 0.92)";
        ctx.font = "italic 14px serif";
        ctx.fillText(
          "Love has no language, yet every language knows how to express it.",
          cx,
          roseY + 148 * scale,
        );
      }

      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [onStageChange, prefersReduced]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
