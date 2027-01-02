"use client";

import { useEffect, useRef } from "react";

interface GlowingHeartCanvasProps {
  prefersReduced: boolean;
}

interface HeartParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  scaleIndex: number;
  phaseOffset: number;
  color: string;
}

const PARTICLE_COUNT = 160;
const HEART_COLORS = [
  "rgba(224, 83, 122, 0.32)",
  "rgba(244, 143, 177, 0.28)",
  "rgba(245, 183, 153, 0.24)",
  "rgba(255, 224, 233, 0.22)",
];

function sampleHeartPoint(t: number, scale: number, cx: number, cy: number) {
  const sinT = Math.sin(t);
  const x = 16 * sinT * sinT * sinT;
  const y = -(
    13 * Math.cos(t) -
    5 * Math.cos(2 * t) -
    2 * Math.cos(3 * t) -
    Math.cos(4 * t)
  );
  return {
    x: cx + x * scale,
    y: cy + y * scale,
  };
}

export function GlowingHeartCanvas({ prefersReduced }: GlowingHeartCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const parent = canvas.parentElement;
      const cssW = parent ? parent.clientWidth : 480;
      const cssH = parent ? parent.clientHeight : 320;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(1, Math.floor(cssW * dpr));
      const targetH = Math.max(1, Math.floor(cssH * dpr));
      const changed = canvas.width !== targetW || canvas.height !== targetH;
      if (changed) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w: cssW, h: cssH, changed };
    };
    const initialSize = resize();

    const w = initialSize.w;
    const h = initialSize.h;
    const cx = w / 2;
    const cy = h * 0.44;
    const baseScale = Math.min(w, h) / 48;

    const particles: HeartParticle[] = Array.from({ length: PARTICLE_COUNT }, (_, i) => {
      const edgeAngle = (i / PARTICLE_COUNT) * Math.PI * 2;
      const spawnDist = Math.max(w, h) * 0.48;
      const sx = cx + Math.cos(edgeAngle) * spawnDist;
      const sy = cy + Math.sin(edgeAngle) * spawnDist;
      const scaleIndex = i % 3;
      const scale = baseScale * (0.72 + scaleIndex * 0.16);
      const t = (i / PARTICLE_COUNT) * Math.PI * 2;
      const target = sampleHeartPoint(t, scale, cx, cy);

      return {
        x: sx,
        y: sy,
        vx: (cx - sx) * 0.85,
        vy: (cy - sy) * 0.85,
        targetX: target.x,
        targetY: target.y,
        scaleIndex,
        phaseOffset: i * 0.37,
        color: HEART_COLORS[i % HEART_COLORS.length],
      };
    });

    if (prefersReduced) {
      ctx.fillStyle = "rgba(26, 13, 21, 0.94)";
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      for (let scaleIdx = 0; scaleIdx < 3; scaleIdx++) {
        const scale = baseScale * (0.74 + scaleIdx * 0.15);
        ctx.strokeStyle = HEART_COLORS[scaleIdx];
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let step = 0; step <= 120; step++) {
          const t = (step / 120) * Math.PI * 2;
          const pt = sampleHeartPoint(t, scale, cx, cy);
          if (step === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
      }
      ctx.globalCompositeOperation = "source-over";
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const tick = (now: number) => {
      const size = resize();
      const curW = size.w;
      const curH = size.h;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      // Trail persistence via translucent fill instead of clearRect
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "rgba(26, 13, 21, 0.08)";
      ctx.fillRect(0, 0, curW, curH);

      // Soft central ember glow
      const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, baseScale * 18);
      glow.addColorStop(0, "rgba(224, 83, 122, 0.09)");
      glow.addColorStop(1, "rgba(26, 13, 21, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, curW, curH);

      // Additive blending for layered crimson-rose ribbons
      ctx.globalCompositeOperation = "lighter";

      for (const p of particles) {
        const prevX = p.x;
        const prevY = p.y;

        if (elapsed < 1.8) {
          // Phase A: Radial Streak Implosion inward
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.96;
          p.vy *= 0.96;
        } else {
          // Phase B & C: Smooth transition onto layered parametric heart curves
          const jitterX = Math.sin(elapsed * 2.1 + p.phaseOffset) * 2.2;
          const jitterY = Math.cos(elapsed * 1.9 + p.phaseOffset) * 2.2;
          const tx = p.targetX + jitterX;
          const ty = p.targetY + jitterY;
          p.x += (tx - p.x) * Math.min(1, dt * 3.2);
          p.y += (ty - p.y) * Math.min(1, dt * 3.2);
        }

        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.scaleIndex === 0 ? 2.2 : 1.5;
        ctx.beginPath();
        ctx.moveTo(prevX, prevY);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }

      ctx.globalCompositeOperation = "source-over";
      rafId = window.requestAnimationFrame(tick);
    };

    ctx.fillStyle = "rgba(26, 13, 21, 0.95)";
    ctx.fillRect(0, 0, w, h);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [prefersReduced]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
