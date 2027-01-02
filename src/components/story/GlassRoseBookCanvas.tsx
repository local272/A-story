"use client";

import { useEffect, useRef } from "react";

interface GlassRoseBookCanvasProps {
  prefersReduced: boolean;
}

const BOOK_GLYPHS = ["@", "*", "+", ":", ".", "~", "#"];

export function GlassRoseBookCanvas({ prefersReduced }: GlassRoseBookCanvasProps) {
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
    let elapsed = prefersReduced ? 12.0 : 0;

    const render = (now: number) => {
      const { w, h } = resize();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      if (!prefersReduced) elapsed += dt;

      const cx = w / 2;
      const baseY = h * 0.58;
      const s = Math.min(w, h) / 460;

      // Deep warm nocturne backdrop
      const bg = ctx.createRadialGradient(cx, baseY - 60 * s, 20, cx, baseY - 40 * s, Math.max(w, h) * 0.72);
      bg.addColorStop(0, "#26121b");
      bg.addColorStop(1, "#0d060a");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "600 10px monospace";

      // Phase A: Gold-leaf embossed seal & crimson velvet book (0s - 3.2s+)
      const bookOpen = Math.min(1, Math.max(0, (elapsed - 1.6) / 1.4));
      const bookW = 190 * s * (0.7 + 0.3 * bookOpen);
      const bookH = 56 * s;

      // Velvet book base + gilded pages
      ctx.fillStyle = "rgba(138, 28, 56, 0.9)";
      ctx.strokeStyle = "rgba(240, 196, 128, 0.85)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(cx - bookW, baseY + 14 * s, bookW * 2, bookH * 0.55, 10 * s);
      ctx.fill();
      ctx.stroke();

      // Cream gilded pages fanning open
      if (bookOpen > 0.1) {
        ctx.fillStyle = "rgba(253, 240, 218, 0.92)";
        ctx.beginPath();
        ctx.ellipse(cx - bookW * 0.45, baseY + 18 * s, bookW * 0.44, 16 * s, -0.05, 0, Math.PI * 2);
        ctx.ellipse(cx + bookW * 0.45, baseY + 18 * s, bookW * 0.44, 16 * s, 0.05, 0, Math.PI * 2);
        ctx.fill();
      }

      // Gold-leaf rose seal on spine/plinth
      if (elapsed < 2.2) {
        const sealAlpha = Math.max(0.2, 1 - Math.max(0, elapsed - 1.5));
        ctx.strokeStyle = `rgba(245, 200, 120, ${sealAlpha.toFixed(2)})`;
        for (let r = 0; r < 3; r++) {
          ctx.beginPath();
          ctx.arc(cx, baseY + 28 * s, (14 + r * 9) * s, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Phase B: Gilded plinth & twin flickering brass candles (2.8s+)
      if (elapsed >= 2.6) {
        const plinthP = Math.min(1, (elapsed - 2.6) / 0.8);
        ctx.fillStyle = "rgba(110, 22, 46, 0.95)";
        ctx.strokeStyle = "rgba(245, 200, 120, 0.9)";
        ctx.beginPath();
        ctx.ellipse(cx, baseY + 8 * s, 86 * s * plinthP, 18 * s * plinthP, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Twin candles
        const candleOffsets = [-116 * s, 116 * s];
        candleOffsets.forEach((ox, idx) => {
          const cxCandle = cx + ox;
          const topY = baseY - 26 * s;
          ctx.fillStyle = "rgba(235, 192, 115, 0.9)";
          ctx.fillRect(cxCandle - 5 * s, topY, 10 * s, 38 * s);
          const sway = Math.sin(elapsed * 4.5 + idx * 1.7) * 2.2 * s;
          const glowR = (28 + Math.sin(elapsed * 6 + idx) * 4) * s;
          const flameGrad = ctx.createRadialGradient(cxCandle + sway, topY - 8 * s, 2, cxCandle + sway, topY - 8 * s, glowR);
          flameGrad.addColorStop(0, "rgba(255, 244, 200, 0.95)");
          flameGrad.addColorStop(0.4, "rgba(255, 183, 77, 0.45)");
          flameGrad.addColorStop(1, "rgba(255, 183, 77, 0)");
          ctx.fillStyle = flameGrad;
          ctx.beginPath();
          ctx.arc(cxCandle + sway, topY - 8 * s, glowR, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#fff8e1";
          ctx.beginPath();
          ctx.ellipse(cxCandle + sway, topY - 8 * s, 3.5 * s, 7 * s, 0, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // Phase C: ASCII Crimson Rose + Glass Cloche Dome + Falling Last Petal (3.6s+)
      if (elapsed >= 3.4) {
        const stemP = Math.min(1, (elapsed - 3.4) / 1.1);
        const roseTopY = baseY - 125 * s * stemP;
        // Curved green ASCII stem & serrated leaves
        ctx.fillStyle = "#81c784";
        for (let i = 0; i < Math.floor(14 * stemP); i++) {
          const sy = baseY + 2 * s - i * 9 * s;
          const sx = cx + Math.sin(i * 0.35) * 5 * s;
          ctx.fillText("|", sx, sy);
        }
        if (stemP > 0.55) {
          ctx.fillText("/leaf\\", cx - 22 * s, baseY - 46 * s);
          ctx.fillText("/leaf\\", cx + 22 * s, baseY - 62 * s);
        }

        // Crimson ASCII rose whorl
        if (stemP > 0.6) {
          const bloomP = Math.min(1, (elapsed - 4.0) / 1.2);
          for (let ring = 0; ring < 5; ring++) {
            const r = (6 + ring * 6.5) * s * bloomP;
            const count = 6 + ring * 3;
            for (let k = 0; k < count; k++) {
              const a = (k / count) * Math.PI * 2 + ring * 0.4 + elapsed * 0.15;
              const px = cx + Math.cos(a) * r;
              const py = roseTopY + Math.sin(a) * r * 0.72;
              ctx.fillStyle = ring % 2 === 0 ? "#e53958" : "#ff8a9e";
              ctx.fillText(BOOK_GLYPHS[(k + ring) % BOOK_GLYPHS.length], px, py);
            }
          }
        }

        // Translucent Glass Cloche Dome (4.4s+)
        if (elapsed >= 4.4) {
          const domeP = Math.min(1, (elapsed - 4.4) / 0.9);
          ctx.save();
          ctx.globalAlpha = domeP;
          ctx.strokeStyle = "rgba(255, 232, 240, 0.45)";
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(cx - 78 * s, baseY + 4 * s);
          ctx.lineTo(cx - 78 * s, baseY - 120 * s);
          ctx.arc(cx, baseY - 120 * s, 78 * s, Math.PI, 0);
          ctx.lineTo(cx + 78 * s, baseY + 4 * s);
          ctx.stroke();

          // Specular rim streak
          ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(cx, baseY - 120 * s, 70 * s, Math.PI * 1.15, Math.PI * 1.42);
          ctx.stroke();
          ctx.restore();
        }

        // Detached Last Petal drifting to rest on plinth (5.2s+)
        if (elapsed >= 5.2) {
          const pTime = prefersReduced ? 1 : Math.min(1, (elapsed - 5.2) / 3.0);
          const py = roseTopY + 18 * s + pTime * (baseY - roseTopY - 18 * s);
          const px = cx + 22 * s + Math.sin(pTime * Math.PI * 3) * 14 * s * (1 - pTime * 0.6);
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(pTime * 1.8);
          ctx.fillStyle = "#ff5277";
          ctx.beginPath();
          ctx.ellipse(0, 0, 6 * s, 3.5 * s, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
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
