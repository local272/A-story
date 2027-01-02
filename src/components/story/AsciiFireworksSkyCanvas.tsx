"use client";

import { useEffect, useRef } from "react";

export interface FireworksLaunchTrigger {
  id: number;
  xPct: number;
  yPct: number;
}

interface AsciiFireworksSkyCanvasProps {
  launches: readonly FireworksLaunchTrigger[];
  prefersReduced: boolean;
}

interface ActiveShell {
  id: number;
  targetX: number;
  targetY: number;
  startX: number;
  startY: number;
  elapsed: number;
  ascentDuration: number;
  satellites: Array<{
    angle: number;
    dist: number;
    delay: number;
    life: number;
    color: string;
  }>;
  willowAngles: number[];
}

const FUSE_GLYPHS = ["|", "!", ":", ".", "+"];
const RING_COLORS = ["#f48fb1", "#e0537a", "#f5c28b", "#fff1eb", "#d6c8ff"];
const DRAG = 0.29;
const ASCENT_BREAK_S = 1.15;

export function AsciiFireworksSkyCanvas({
  launches,
  prefersReduced,
}: AsciiFireworksSkyCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const shellsRef = useRef<ActiveShell[]>([]);
  const seenIdsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    for (const launch of launches) {
      if (seenIdsRef.current.has(launch.id)) continue;
      seenIdsRef.current.add(launch.id);

      const width = canvas.width || 640;
      const height = canvas.height || 320;
      const horizonY = height * 0.72;
      const targetX = (launch.xPct / 100) * width;
      const targetY = Math.min(horizonY - 24, Math.max(28, (launch.yPct / 100) * height));

      const satellites = Array.from({ length: 6 }, (_, idx) => ({
        angle: (idx / 6) * Math.PI * 2 + (launch.id % 5) * 0.2,
        dist: 38 + (idx % 3) * 14,
        delay: 0.45 + (idx % 3) * 0.22,
        life: 1.6,
        color: RING_COLORS[(idx + launch.id) % RING_COLORS.length],
      }));

      const willowAngles = Array.from({ length: 18 }, (_, i) => (i / 18) * Math.PI * 2);

      shellsRef.current = [
        ...shellsRef.current.slice(-5),
        {
          id: launch.id,
          targetX,
          targetY,
          startX: targetX + (((launch.id % 3) - 1) * 14),
          startY: horizonY,
          elapsed: 0,
          ascentDuration: prefersReduced ? 0.05 : ASCENT_BREAK_S,
          satellites,
          willowAngles,
        },
      ];
    }
  }, [launches, prefersReduced]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let totalTime = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      const cssW = parent ? parent.clientWidth : 640;
      const cssH = parent ? parent.clientHeight : 320;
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

    const drawBridge = (
      cx: number,
      horizonY: number,
      span: number,
      towerH: number,
      pulse: number,
    ) => {
      const leftTower = cx - span * 0.28;
      const rightTower = cx + span * 0.28;
      ctx.strokeStyle = "rgba(244, 179, 200, 0.26)";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(cx - span * 0.5, horizonY);
      ctx.lineTo(cx + span * 0.5, horizonY);
      ctx.moveTo(leftTower, horizonY);
      ctx.lineTo(leftTower, horizonY - towerH);
      ctx.moveTo(rightTower, horizonY);
      ctx.lineTo(rightTower, horizonY - towerH);
      ctx.moveTo(cx - span * 0.5, horizonY);
      ctx.quadraticCurveTo(cx - span * 0.39, horizonY - towerH * 0.25, leftTower, horizonY - towerH);
      ctx.quadraticCurveTo(cx, horizonY - towerH * 0.12, rightTower, horizonY - towerH);
      ctx.quadraticCurveTo(cx + span * 0.39, horizonY - towerH * 0.25, cx + span * 0.5, horizonY);
      ctx.stroke();

      // Tower beacons
      const beaconAlpha = 0.45 + 0.45 * Math.sin(pulse * 2.4);
      ctx.fillStyle = `rgba(240, 98, 146, ${beaconAlpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(leftTower, horizonY - towerH, 2.2, 0, Math.PI * 2);
      ctx.arc(rightTower, horizonY - towerH, 2.2, 0, Math.PI * 2);
      ctx.fill();
    };

    const renderFrame = (now: number) => {
      const { w, h, dpr } = resize();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      totalTime += dt;

      const horizonY = h * 0.72;

      // Harmonized twilight-rose night sky
      const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
      skyGrad.addColorStop(0, "#190e16");
      skyGrad.addColorStop(0.6, "#281421");
      skyGrad.addColorStop(1, "#381c2b");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, horizonY);

      // ASCII starfield
      ctx.font = "11px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 0; i < 28; i++) {
        const sx = ((i * 97 + 31) % 94 + 3) * (w / 100);
        const sy = ((i * 53 + 13) % 58 + 4) * (h / 100);
        const twinkle = 0.22 + 0.32 * Math.sin(totalTime * 1.4 + i);
        ctx.fillStyle = i % 3 === 0 ? `rgba(245, 194, 139, ${twinkle.toFixed(2)})` : `rgba(255, 228, 236, ${twinkle.toFixed(2)})`;
        ctx.fillText(i % 4 === 0 ? "+" : ".", sx, sy);
      }

      // Twin suspension bridges & city shoreline
      drawBridge(w * 0.27, horizonY, w * 0.42, h * 0.17, totalTime);
      drawBridge(w * 0.73, horizonY, w * 0.42, h * 0.17, totalTime + 1.1);

      for (let i = 0; i < 36; i++) {
        const lx = ((i * 29 + 7) % 96 + 2) * (w / 100);
        const tw = 0.35 + 0.35 * Math.sin(totalTime * 2 + i * 1.7);
        ctx.fillStyle = i % 2 === 0 ? `rgba(245, 194, 139, ${tw.toFixed(2)})` : `rgba(244, 143, 177, ${tw.toFixed(2)})`;
        ctx.fillRect(lx, horizonY - 3 - (i % 4) * 2, 2, 2);
      }

      // Active shells
      const nextShells: ActiveShell[] = [];
      for (const shell of shellsRef.current) {
        shell.elapsed += prefersReduced ? 0 : dt;
        const t = shell.elapsed;

        if (t < shell.ascentDuration) {
          const p = t / shell.ascentDuration;
          const easeP = 1 - Math.pow(1 - p, 2);
          const curX = shell.startX + (shell.targetX - shell.startX) * easeP;
          const curY = shell.startY + (shell.targetY - shell.startY) * easeP;
          for (let k = 0; k < FUSE_GLYPHS.length; k++) {
            const alpha = Math.max(0.15, 1 - k * 0.18);
            ctx.fillStyle = `rgba(245, 194, 139, ${alpha.toFixed(2)})`;
            ctx.fillText(FUSE_GLYPHS[k], curX, curY + k * 9);
          }
          nextShells.push(shell);
          continue;
        }

        const age = prefersReduced ? 0.9 : t - shell.ascentDuration;
        if (age > 4.8) continue;
        nextShells.push(shell);

        // Atmospheric sky illumination bloom & chrysanthemum flash
        if (age < 1.2) {
          const skyGlowAlpha = (1 - age / 1.2) * 0.22;
          const skyGlow = ctx.createRadialGradient(
            shell.targetX,
            shell.targetY,
            8,
            shell.targetX,
            shell.targetY,
            190,
          );
          skyGlow.addColorStop(0, `rgba(244, 143, 177, ${skyGlowAlpha.toFixed(2)})`);
          skyGlow.addColorStop(1, "rgba(244, 143, 177, 0)");
          ctx.fillStyle = skyGlow;
          ctx.beginPath();
          ctx.arc(shell.targetX, shell.targetY, 190, 0, Math.PI * 2);
          ctx.fill();
        }
        if (age < 0.35) {
          const flashAlpha = (1 - age / 0.35) * 0.55;
          const flashGrad = ctx.createRadialGradient(
            shell.targetX,
            shell.targetY,
            2,
            shell.targetX,
            shell.targetY,
            46,
          );
          flashGrad.addColorStop(0, `rgba(255, 241, 235, ${flashAlpha.toFixed(2)})`);
          flashGrad.addColorStop(1, "rgba(255, 241, 235, 0)");
          ctx.fillStyle = flashGrad;
          ctx.beginPath();
          ctx.arc(shell.targetX, shell.targetY, 46, 0, Math.PI * 2);
          ctx.fill();
        }

        const spread = age * (1 - 0.27 * Math.exp(-age));
        const ringAlpha = Math.max(0, 1 - age / 3.2);
        for (let ring = 0; ring < 4; ring++) {
          const radius = (18 + ring * 13) * Math.min(1.65, spread * 1.15);
          ctx.fillStyle = RING_COLORS[(ring + shell.id) % RING_COLORS.length];
          ctx.globalAlpha = ringAlpha * (1 - ring * 0.12);
          const count = 14 + ring * 4;
          for (let j = 0; j < count; j++) {
            const ang = (j / count) * Math.PI * 2 + ring * 0.25;
            const px = shell.targetX + Math.cos(ang) * radius;
            const py = shell.targetY + Math.sin(ang) * radius + age * age * 5.2;
            ctx.fillText(j % 2 === 0 ? "*" : ".", px, py);
          }
        }

        // Satellites
        for (const sat of shell.satellites) {
          const sdt = age - sat.delay;
          if (sdt > 0 && sdt < sat.life) {
            const sx = shell.targetX + Math.cos(sat.angle) * sat.dist;
            const sy = shell.targetY + Math.sin(sat.angle) * sat.dist;
            const sr = sdt * 22;
            ctx.fillStyle = sat.color;
            ctx.globalAlpha = Math.max(0, 1 - sdt / sat.life);
            for (let k = 0; k < 8; k++) {
              const a = (k / 8) * Math.PI * 2;
              ctx.fillText("+", sx + Math.cos(a) * sr, sy + Math.sin(a) * sr);
            }
          }
        }

        // Willow cascade trails with gravity & drag
        if (age > 0.6) {
          const wAge = age - 0.6;
          const fall = (wAge * wAge * 18) * Math.exp(-DRAG * wAge * 0.45);
          ctx.fillStyle = "#f5c28b";
          ctx.globalAlpha = Math.max(0, 0.78 - wAge / 4.0);
          for (const ang of shell.willowAngles) {
            const wx = shell.targetX + Math.cos(ang) * (44 + wAge * 16);
            const wy = shell.targetY + Math.sin(ang) * 28 + fall;
            if (wy < horizonY - 4) {
              ctx.fillText("|", wx, wy);
              ctx.fillText(".", wx, wy - 7);
            }
          }
        }
        ctx.globalAlpha = 1;
      }
      shellsRef.current = nextShells;

      // Water reflection band below horizon with sin(2 * pi * t / 3) ripple
      const waterGrad = ctx.createLinearGradient(0, horizonY, 0, h);
      waterGrad.addColorStop(0, "#24111c");
      waterGrad.addColorStop(1, "#130910");
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, horizonY, w, h - horizonY);

      const waveShift = Math.sin((2 * Math.PI * totalTime) / 3) * 4;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const horizonPx = Math.floor(horizonY * dpr);
      const waterH = Math.max(1, canvas.height - horizonPx);
      ctx.beginPath();
      ctx.rect(0, horizonPx, canvas.width, waterH);
      ctx.clip();
      ctx.globalAlpha = 0.24;
      ctx.drawImage(
        canvas,
        0,
        Math.max(0, horizonPx - waterH),
        canvas.width,
        waterH,
        waveShift * dpr,
        horizonPx,
        canvas.width,
        waterH,
      );
      ctx.restore();

      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);
    const onResize = () => {
      if (prefersReduced) {
        window.requestAnimationFrame(renderFrame);
      }
    };
    window.addEventListener("resize", onResize);
    const observer =
      typeof ResizeObserver !== "undefined" && canvas.parentElement
        ? new ResizeObserver(onResize)
        : null;
    if (observer && canvas.parentElement) {
      observer.observe(canvas.parentElement);
    }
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
