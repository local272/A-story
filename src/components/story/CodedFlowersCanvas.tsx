"use client";

import { useEffect, useRef } from "react";

interface CodedFlowersCanvasProps {
  prefersReduced: boolean;
}

const CODE_STEPS = [
  'const bouquet = new Bouquet()',
  'bouquet.paper("cream")',
  'let camellia = grow(1)',
  'dahlia.petals = "i love you"',
  'amaryllis.color = "blush"',
  'lotus.color = "peach"',
  'anemone.color = "violet"',
  'let leaves = grow("eucalyptus")',
  'ribbon.tie(bouquet)',
  'send(bouquet, her)',
];

function drawPolarFlower(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  petals: number,
  color: string,
  progress: number,
) {
  if (progress <= 0) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.25;
  ctx.setLineDash([3, 3]);
  ctx.globalAlpha = Math.min(1, progress) * 0.9;
  ctx.beginPath();
  const maxStep = Math.floor(140 * Math.min(1, progress));
  for (let i = 0; i <= maxStep; i++) {
    const t = (i / 140) * Math.PI * 2;
    const r = radius * (0.45 + 0.55 * Math.abs(Math.sin(petals * t * 0.5)));
    const x = cx + Math.cos(t) * r;
    const y = cy + Math.sin(t) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

export function CodedFlowersCanvas({ prefersReduced }: CodedFlowersCanvasProps) {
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
    let elapsed = prefersReduced ? 8.0 : 0;

    const render = (now: number) => {
      const { w, h } = resize();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      if (!prefersReduced) elapsed += dt;

      const cx = w / 2;
      const cy = h * 0.44;
      const s = Math.min(w, h) / 480;

      // High-contrast dark rose-ink background
      const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(w, h) * 0.72);
      bg.addColorStop(0, "#1c0d16");
      bg.addColorStop(1, "#090407");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Top story framing: "he's bad with words"
      ctx.textAlign = "center";
      ctx.font = `italic ${Math.round(14 * Math.max(0.85, s))}px serif`;
      ctx.fillStyle = "rgba(255, 228, 236, 0.78)";
      ctx.fillText("he's bad with words", cx, Math.max(66, h * 0.1));

      // 1. Pleated cream wireframe wrapper cone (0.3s - 1.6s)
      const wrapP = Math.min(1, Math.max(0, (elapsed - 0.3) / 1.2));
      if (wrapP > 0) {
        ctx.save();
        ctx.strokeStyle = "rgba(255, 244, 232, 0.48)";
        ctx.setLineDash([2, 4]);
        ctx.lineWidth = 1.1;
        for (let i = -8; i <= 8; i++) {
          ctx.beginPath();
          ctx.moveTo(cx, cy + 125 * s);
          ctx.lineTo(cx + i * 11 * s * wrapP, cy - 10 * s);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2. Wireframe flower blooms sequenced with JS builder steps
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      drawPolarFlower(ctx, cx - 42 * s, cy - 42 * s, 32 * s, 6, "#f48fb1", (elapsed - 1.2) / 0.8); // camellia
      drawPolarFlower(ctx, cx + 6 * s, cy - 58 * s, 38 * s, 8, "#ff6090", (elapsed - 1.9) / 0.8); // dahlia
      drawPolarFlower(ctx, cx + 48 * s, cy - 36 * s, 30 * s, 5, "#f8bbd0", (elapsed - 2.6) / 0.8); // amaryllis
      drawPolarFlower(ctx, cx - 22 * s, cy - 8 * s, 28 * s, 7, "#ffccbc", (elapsed - 3.2) / 0.8); // lotus
      drawPolarFlower(ctx, cx + 28 * s, cy - 6 * s, 26 * s, 6, "#ce93d8", (elapsed - 3.8) / 0.8); // anemone
      ctx.restore();

      // Eucalyptus wireframe leaves (4.2s+)
      if (elapsed >= 4.2) {
        const leafP = Math.min(1, (elapsed - 4.2) / 0.8);
        ctx.save();
        ctx.strokeStyle = "rgba(165, 214, 167, 0.65)";
        ctx.setLineDash([2, 3]);
        for (let i = 0; i < 6; i++) {
          const ang = -Math.PI * 0.85 + (i / 5) * Math.PI * 0.7;
          ctx.beginPath();
          ctx.ellipse(
            cx + Math.cos(ang) * 76 * s * leafP,
            cy - 18 * s + Math.sin(ang) * 54 * s * leafP,
            12 * s,
            5 * s,
            ang,
            0,
            Math.PI * 2,
          );
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. Ribbon bow + hanging heart tag (4.8s+)
      if (elapsed >= 4.8) {
        ctx.strokeStyle = "rgba(255, 241, 235, 0.85)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(cx - 14 * s, cy + 58 * s, 14 * s, 7 * s, -0.3, 0, Math.PI * 2);
        ctx.ellipse(cx + 14 * s, cy + 58 * s, 14 * s, 7 * s, 0.3, 0, Math.PI * 2);
        ctx.stroke();

        // Hanging heart tag
        ctx.strokeStyle = "rgba(244, 143, 177, 0.85)";
        ctx.strokeRect(cx + 18 * s, cy + 70 * s, 20 * s, 24 * s);
        ctx.fillStyle = "#ff6090";
        ctx.font = `${Math.round(12 * s)}px sans-serif`;
        ctx.fillText("❤", cx + 28 * s, cy + 86 * s);
      }

      // Animated JS command line readout
      const cmdIndex = Math.min(CODE_STEPS.length - 1, Math.floor(elapsed / 0.55));
      ctx.font = "500 11px monospace";
      ctx.fillStyle = "rgba(244, 179, 200, 0.82)";
      ctx.fillText(`> ${CODE_STEPS[cmdIndex]}`, cx, cy + 150 * s);

      if (elapsed >= 5.6) {
        ctx.font = `italic ${Math.round(15 * Math.max(0.85, s))}px serif`;
        ctx.fillStyle = "rgba(255, 241, 235, 0.94)";
        ctx.fillText("so he coded her flowers ❤", cx, cy + 174 * s);
      }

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
  }, [prefersReduced]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
