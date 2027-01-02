"use client";

import { useEffect, useRef } from "react";

interface DiamondArtBouquetCanvasProps {
  prefersReduced: boolean;
}

interface BouquetPoint {
  x: number;
  y: number;
  z: number;
  color: string;
  glyph: string;
  appearAt: number;
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function buildBouquetPoints(): BouquetPoint[] {
  const pts: BouquetPoint[] = [];

  // 1. Pleated pink wrapping paper cone + bow (appears 0.2s - 2.2s)
  for (let ring = 0; ring < 14; ring++) {
    const t = ring / 13;
    const y = 135 - t * 140;
    const baseR = 14 + t * 88;
    const count = 24 + ring * 3;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const pleat = 1 + 0.08 * Math.sin(7 * a);
      const r = baseR * pleat;
      pts.push({
        x: Math.cos(a) * r,
        y,
        z: Math.sin(a) * r,
        color: ring % 3 === 0 ? "#f8bbd0" : "#f48fb1",
        glyph: i % 2 === 0 ? "wrap()" : ".",
        appearAt: 0.2 + t * 1.8,
      });
    }
  }

  // Ribbon bow at cone waist
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const loop = Math.sin(2 * a);
    pts.push({
      x: Math.cos(a) * 34 * Math.abs(loop) + (loop >= 0 ? 10 : -10),
      y: 72 + Math.sin(a) * 14,
      z: 22 + Math.cos(a) * 6,
      color: "#ff80ab",
      glyph: "bow()",
      appearAt: 1.7 + (i % 8) * 0.05,
    });
  }

  // 2. Foliage & green leaves (appears 2.0s - 3.0s)
  for (let i = 0; i < 90; i++) {
    const a = i * GOLDEN_ANGLE;
    const r = 45 + (i % 6) * 10;
    pts.push({
      x: Math.cos(a) * r,
      y: -14 - (i % 5) * 8,
      z: Math.sin(a) * r,
      color: i % 2 === 0 ? "#66bb6a" : "#81c784",
      glyph: "leaf()",
      appearAt: 2.0 + (i / 90) * 0.9,
    });
  }

  // 3. Central & surrounding 17-petal roses using golden-angle spiral + lean + curl (2.6s - 4.6s)
  const roseCenters = [
    { cx: 0, cy: -52, cz: 10, scale: 1.12, colorA: "#f48fb1", colorB: "#fce4ec", glyph: "lily()" },
    { cx: -52, cy: -34, cz: 22, scale: 0.85, colorA: "#f06292", colorB: "#f8bbd0", glyph: "rose()" },
    { cx: 52, cy: -34, cz: 18, scale: 0.85, colorA: "#fce4ec", colorB: "#f48fb1", glyph: "rose()" },
    { cx: 0, cy: -24, cz: -46, scale: 0.82, colorA: "#f8bbd0", colorB: "#fff1eb", glyph: "rose()" },
    { cx: -32, cy: -48, cz: -32, scale: 0.78, colorA: "#e57373", colorB: "#fce4ec", glyph: "rose()" },
    { cx: 34, cy: -46, cz: -30, scale: 0.78, colorA: "#f48fb1", colorB: "#fff1eb", glyph: "bloom" },
  ];

  roseCenters.forEach((rc, rIdx) => {
    const petals = 17;
    for (let k = 0; k < petals; k++) {
      const q = k / (petals - 1);
      const theta = k * GOLDEN_ANGLE;
      const reach = (24 + 14 * q) * rc.scale;
      const lean = (3 + 62 * Math.pow(q, 1.15)) * (Math.PI / 180);
      for (let sStep = 0; sStep < 5; sStep++) {
        const s = 0.25 + (sStep / 4) * 0.75;
        const curl = 0.55 * q * smoothstep(0.62, 1.0, s);
        const r = reach * s * Math.sin(lean + curl);
        const py = rc.cy - reach * s * Math.cos(lean) * 0.55;
        pts.push({
          x: rc.cx + Math.cos(theta) * r,
          y: py,
          z: rc.cz + Math.sin(theta) * r,
          color: s > 0.75 ? rc.colorB : rc.colorA,
          glyph: rc.glyph,
          appearAt: 2.5 + rIdx * 0.22 + q * 1.1,
        });
      }
    }
    // Warm orange stamens in center lily
    if (rIdx === 0) {
      for (let st = 0; st < 8; st++) {
        const sa = (st / 8) * Math.PI * 2;
        pts.push({
          x: rc.cx + Math.cos(sa) * 9,
          y: rc.cy - 12,
          z: rc.cz + Math.sin(sa) * 9,
          color: "#ffb74d",
          glyph: "*",
          appearAt: 3.4,
        });
      }
    }
  });

  // 4. Blue accent florets / baby's-breath (4.0s - 4.9s)
  for (let i = 0; i < 42; i++) {
    const a = i * GOLDEN_ANGLE * 1.3;
    const r = 64 + (i % 4) * 9;
    pts.push({
      x: Math.cos(a) * r,
      y: -58 - (i % 4) * 7,
      z: Math.sin(a) * r,
      color: i % 2 === 0 ? "#64b5f6" : "#90caf9",
      glyph: "+",
      appearAt: 4.0 + (i / 42) * 0.8,
    });
  }

  return pts;
}

export function DiamondArtBouquetCanvas({ prefersReduced }: DiamondArtBouquetCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const points = buildBouquetPoints();
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = prefersReduced ? 8.0 : 0;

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
      return { w: cssW, h: cssH, dpr };
    };
    resize();

    const render = (now: number) => {
      const { w, h } = resize();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      if (!prefersReduced) {
        elapsed += dt;
      }
      const cx = w / 2;
      const cy = h * 0.46;

      // Twilight-rose dark backdrop
      const bg = ctx.createRadialGradient(cx, cy, 20, cx, cy, Math.max(w, h) * 0.7);
      bg.addColorStop(0, "#2b1623");
      bg.addColorStop(1, "#140910");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Camera orbit + gentle macro zoom pass between 6.6s and 11.2s
      const rotY = elapsed * 0.42;
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const macroFactor =
        !prefersReduced && elapsed > 6.6 && elapsed < 11.6
          ? 1 + 0.55 * Math.sin(((elapsed - 6.6) / 5.0) * Math.PI)
          : 1;
      const baseScale = (Math.min(w, h) / 360) * macroFactor;

      const projected: Array<{ sx: number; sy: number; z: number; color: string; glyph: string }> = [];
      for (const p of points) {
        if (elapsed < p.appearAt) continue;
        const rx = p.x * cosY - p.z * sinY;
        const rz = p.x * sinY + p.z * cosY;
        const perspective = 360 / (360 - rz);
        projected.push({
          sx: cx + rx * baseScale * perspective,
          sy: cy + p.y * baseScale * perspective,
          z: rz,
          color: p.color,
          glyph: p.glyph,
        });
      }

      projected.sort((a, b) => a.z - b.z);

      const useMacroText = macroFactor > 1.22;
      ctx.font = useMacroText ? "600 9px monospace" : "600 8px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      for (const pt of projected) {
        ctx.fillStyle = pt.color;
        if (useMacroText) {
          ctx.fillText(pt.glyph, pt.sx, pt.sy);
        } else {
          ctx.beginPath();
          ctx.arc(pt.sx, pt.sy, 2.2 * (pt.z > 0 ? 1.15 : 0.9), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Glowing blue butterfly companion on Lissajous path
      const bx = cx + Math.sin(elapsed * 1.1) * Math.min(w * 0.24, 150);
      const by = cy - 95 * baseScale + Math.sin(elapsed * 2.2) * 28;
      const flap = 0.55 + 0.45 * Math.abs(Math.sin(elapsed * 9));
      ctx.save();
      ctx.translate(bx, by);
      ctx.fillStyle = "rgba(100, 181, 246, 0.9)";
      ctx.beginPath();
      ctx.ellipse(-7 * flap, -3, 8 * flap, 5, -0.35, 0, Math.PI * 2);
      ctx.ellipse(7 * flap, -3, 8 * flap, 5, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    rafId = window.requestAnimationFrame(render);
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
