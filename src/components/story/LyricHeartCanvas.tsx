"use client";

import { useEffect, useRef } from "react";

interface LyricHeartCanvasProps {
  prefersReduced: boolean;
  phrase?: string;
}

const CUE_PHRASES = [
  "I wanna be yours",
  "Secrets I have held in my heart",
  "Are harder to hide than I thought",
  "Maybe I just wanna be yours",
  "Wanna be yours",
];

function isInsideHeart(nx: number, ny: number): boolean {
  // Implicit heart SDF: (x^2 + y^2 - 1)^3 - x^2 * y^3 <= 0 (with y flipped upward)
  const y = -ny;
  const a = nx * nx + y * y - 1;
  return a * a * a - nx * nx * y * y * y <= 0;
}

export function LyricHeartCanvas({ prefersReduced, phrase }: LyricHeartCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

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

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = prefersReduced ? 4.0 : 0;

    const render = (now: number) => {
      const { w, h } = resize();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      if (!prefersReduced) elapsed += dt;

      const cx = w / 2;
      const cy = h * 0.4;
      const s = Math.min(w, h) / 420;
      const pulse = prefersReduced ? 1 : 1 + 0.045 * Math.sin(elapsed * 3.4);

      const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, Math.max(w, h) * 0.72);
      bg.addColorStop(0, "#291019");
      bg.addColorStop(1, "#0b0407");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Split crimson/off-white typographic heart mask
      const activeText =
        phrase && phrase.trim().length > 0
          ? phrase.trim()
          : CUE_PHRASES[Math.floor(elapsed / 2.2) % CUE_PHRASES.length];
      const chars = activeText.replace(/\s+/g, " ");

      ctx.font = `600 ${Math.max(8, Math.round(9 * s))}px monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const gridR = 110 * s * pulse;
      const stepX = 11 * s;
      const stepY = 12 * s;
      let charIdx = 0;

      for (let dy = -gridR; dy <= gridR; dy += stepY) {
        const ny = (dy / gridR) * 1.25 - 0.1;
        for (let dx = -gridR; dx <= gridR; dx += stepX) {
          const nx = (dx / gridR) * 1.25;
          if (!isInsideHeart(nx, ny)) continue;
          const ch = chars[charIdx % chars.length] ?? "*";
          charIdx++;
          const isLeftLobe = dx < 0;
          ctx.fillStyle = isLeftLobe ? "#e0537a" : "#fff1eb";
          ctx.fillText(ch, cx + dx, cy + dy);
        }
      }

      // Flying glowing letter orb from bottom cue line into heart
      if (!prefersReduced) {
        const orbT = (elapsed * 0.9) % 1;
        const orbX = cx + Math.sin(orbT * Math.PI * 2) * 38 * s;
        const orbY = cy + 145 * s * (1 - orbT);
        ctx.fillStyle = "rgba(244, 143, 177, 0.9)";
        ctx.beginPath();
        ctx.arc(orbX, orbY, 9 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#12060b";
        ctx.font = `700 ${Math.round(10 * s)}px monospace`;
        ctx.fillText(chars[Math.floor(elapsed * 2) % chars.length] || "♥", orbX, orbY);
      }

      // Center hero italic lyric
      ctx.font = `italic 600 ${Math.max(13, Math.round(16 * s))}px serif`;
      ctx.fillStyle = "rgba(255, 246, 240, 0.96)";
      ctx.fillText(activeText, cx, cy + 145 * s);

      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    rafId = window.requestAnimationFrame(render);
    const onResize = () => {
      if (prefersReduced) window.requestAnimationFrame(render);
    };
    window.addEventListener("resize", onResize);
    const observer =
      typeof ResizeObserver !== "undefined" && canvas.parentElement
        ? new ResizeObserver(onResize)
        : null;
    if (observer && canvas.parentElement) observer.observe(canvas.parentElement);

    return () => {
      window.removeEventListener("resize", onResize);
      observer?.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [phrase, prefersReduced]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
