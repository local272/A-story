"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { RotateCcw, Sparkles } from "lucide-react";

type RoseStage =
  | "atmosphere"
  | "envelope"
  | "seal"
  | "opening"
  | "letter"
  | "transform"
  | "blooming"
  | "bloomed";

interface LetterToRoseCanvasProps {
  salutation?: string;
  openingLine?: string;
}

const LOGICAL_W = 340;
const LOGICAL_H = 460;
const CELL = 5;
const COLS = Math.floor(LOGICAL_W / CELL); // 68
const ROWS = Math.floor(LOGICAL_H / CELL); // 92

const ATLAS_GLYPHS = " .:-=+*#%@\\/|&_~";
const RAMP = " .:-=+*#%@";

// 6 curated romantic palette tones (gold, cream, deepCrimson, dustyRose, blushRim, sage)
const PALETTE = [
  "#f4d1b4", // 0: gold-cream envelope
  "#fff2e6", // 1: cream highlight / text paper
  "#9f2e52", // 2: deep crimson shadow / lining
  "#d94f78", // 3: dusty rose body
  "#fad0df", // 4: blush outer petal rim
  "#7eb88c", // 5: sage stem & leaves
] as const;

const GLYPH_INDEX = new Map<string, number>(
  Array.from(ATLAS_GLYPHS).map((ch, idx) => [ch, idx]),
);

function glyphIdx(ch: string): number {
  return GLYPH_INDEX.get(ch) ?? 1;
}

function rampGlyphIdx(lum: number): number {
  const clamped = lum < 0 ? 0 : lum > 1 ? 1 : lum;
  const ch = RAMP[Math.min(RAMP.length - 1, Math.floor(clamped * (RAMP.length - 1)))];
  return glyphIdx(ch);
}

function pseudo(i: number, salt: number): number {
  const v = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function stageFromTime(t: number): RoseStage {
  if (t < 1.4) return "atmosphere";
  if (t < 3.4) return "envelope";
  if (t < 5.2) return "seal";
  if (t < 6.6) return "opening";
  if (t < 9.4) return "letter";
  if (t < 12.2) return "transform";
  if (t < 15.8) return "blooming";
  return "bloomed";
}

function stageLabel(stage: RoseStage): string {
  switch (stage) {
    case "atmosphere":
      return "Gathering";
    case "envelope":
      return "Folded";
    case "seal":
      return "Sealed";
    case "opening":
      return "Opening";
    case "letter":
      return "Letter";
    case "transform":
      return "Unweaving";
    case "blooming":
      return "Blooming";
    case "bloomed":
      return "In bloom";
  }
}

interface PetalLobe {
  angle: number;
  rIn: number;
  rOut: number;
  halfW: number;
  curl: number;
  zOrder: number;
  band: "inner" | "mid" | "outer";
}

// 11 sculpted cupped-lobe petals (4 inner asymmetric + 7 broader middle/outer petals)
const PETAL_LOBES: readonly PetalLobe[] = [
  // 4 inner overlapping asymmetric petals
  { angle: -0.9, rIn: 14, rOut: 40, halfW: 0.92, curl: 0.25, zOrder: 1, band: "inner" },
  { angle: 0.75, rIn: 15, rOut: 43, halfW: 0.95, curl: 0.28, zOrder: 2, band: "inner" },
  { angle: 2.35, rIn: 14, rOut: 41, halfW: 0.9, curl: 0.24, zOrder: 3, band: "inner" },
  { angle: -2.55, rIn: 16, rOut: 46, halfW: 0.96, curl: 0.3, zOrder: 4, band: "inner" },
  // 7 broader middle & outer cupped petals
  { angle: -1.65, rIn: 28, rOut: 68, halfW: 0.88, curl: 0.35, zOrder: 5, band: "mid" },
  { angle: -0.32, rIn: 30, rOut: 72, halfW: 0.86, curl: 0.38, zOrder: 6, band: "mid" },
  { angle: 1.25, rIn: 29, rOut: 70, halfW: 0.9, curl: 0.36, zOrder: 7, band: "mid" },
  { angle: 2.85, rIn: 32, rOut: 78, halfW: 0.88, curl: 0.4, zOrder: 8, band: "outer" },
  { angle: -2.18, rIn: 40, rOut: 92, halfW: 0.82, curl: 0.45, zOrder: 9, band: "outer" },
  { angle: 0.35, rIn: 42, rOut: 95, halfW: 0.84, curl: 0.48, zOrder: 10, band: "outer" },
  { angle: 1.88, rIn: 40, rOut: 91, halfW: 0.82, curl: 0.44, zOrder: 11, band: "outer" },
];

const STARS = Array.from({ length: 82 }, (_, i) => ({
  x: pseudo(i, 1) * LOGICAL_W,
  y: pseudo(i, 2) * LOGICAL_H,
  phase: pseudo(i, 3) * Math.PI * 2,
  speed: 0.65 + pseudo(i, 4) * 1.35,
  alpha: 0.14 + pseudo(i, 5) * 0.4,
  glyph: i % 5 === 0 ? glyphIdx("*") : i % 3 === 0 ? glyphIdx(":") : glyphIdx("."),
}));

const INWARD_MOTES = Array.from({ length: 28 }, (_, i) => ({
  startX: pseudo(i, 21) * LOGICAL_W,
  startY: pseudo(i, 22) * LOGICAL_H,
  curve: (pseudo(i, 23) - 0.5) * 80,
  glyph: i % 2 === 0 ? glyphIdx("*") : glyphIdx("."),
}));

function wrapOpeningExcerpt(raw: string): string[] {
  const clean = raw.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const truncated = clean.length > 52 ? `${clean.slice(0, 49).trimEnd()}...` : clean;
  const words = truncated.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if ((current ? `${current} ${w}` : w).length <= 26) {
      current = current ? `${current} ${w}` : w;
    } else {
      if (current) lines.push(current);
      current = w;
    }
    if (lines.length === 2) break;
  }
  if (current && lines.length < 2) lines.push(current);
  return lines;
}

function buildGlyphAtlas(dpr: number, glyphs: string): HTMLCanvasElement {
  const atlas = document.createElement("canvas");
  const cellPx = Math.ceil(CELL * dpr);
  atlas.width = glyphs.length * cellPx;
  atlas.height = PALETTE.length * cellPx;
  const actx = atlas.getContext("2d");
  if (!actx) return atlas;

  actx.scale(dpr, dpr);
  actx.font = `600 ${CELL + 0.6}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  actx.textAlign = "center";
  actx.textBaseline = "middle";

  for (let p = 0; p < PALETTE.length; p++) {
    actx.fillStyle = PALETTE[p];
    for (let g = 0; g < glyphs.length; g++) {
      actx.fillText(
        glyphs[g],
        g * CELL + CELL * 0.5,
        p * CELL + CELL * 0.5,
      );
    }
  }
  return atlas;
}

export function LetterToRoseCanvas({
  salutation = "My love,",
  openingLine = "",
}: LetterToRoseCanvasProps) {
  const prefersReduced = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stage, setStage] = useState<RoseStage>(
    prefersReduced ? "bloomed" : "atmosphere",
  );
  const [runId, setRunId] = useState(0);

  const excerptLines = useMemo(
    () => wrapOpeningExcerpt(openingLine),
    [openingLine],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = LOGICAL_W * dpr;
    canvas.height = LOGICAL_H * dpr;

    // Extend offscreen sprite atlas with unique characters from salutation + excerpt
    let atlasGlyphs = ATLAS_GLYPHS;
    const localGlyphMap = new Map<string, number>(GLYPH_INDEX);
    const registerChar = (ch: string): number => {
      const existing = localGlyphMap.get(ch);
      if (existing !== undefined) return existing;
      const idx = atlasGlyphs.length;
      atlasGlyphs += ch;
      localGlyphMap.set(ch, idx);
      return idx;
    };
    for (const ch of salutation) {
      if (ch.trim()) registerChar(ch);
    }
    for (const line of excerptLines) {
      for (const ch of line) {
        if (ch.trim()) registerChar(ch);
      }
    }

    const atlas = buildGlyphAtlas(dpr, atlasGlyphs);
    const atlasCell = Math.ceil(CELL * dpr);

    const stamp = (gIdx: number, colorIdx: number, dx: number, dy: number, alpha = 1) => {
      if (alpha <= 0.04) return;
      ctx.globalAlpha = alpha > 1 ? 1 : alpha;
      ctx.drawImage(
        atlas,
        gIdx * atlasCell,
        colorIdx * atlasCell,
        atlasCell,
        atlasCell,
        dx - CELL * 0.5,
        dy - CELL * 0.5,
        CELL,
        CELL,
      );
    };

    // Preallocated particle pools (zero per-frame allocations)
    const MAX_EMBERS = 14;
    const emberX = new Float32Array(MAX_EMBERS);
    const emberY = new Float32Array(MAX_EMBERS);
    const emberVx = new Float32Array(MAX_EMBERS);
    const emberVy = new Float32Array(MAX_EMBERS);
    for (let i = 0; i < MAX_EMBERS; i++) {
      emberX[i] = LOGICAL_W * 0.5 + (pseudo(i, 41) - 0.5) * 20;
      emberY[i] = LOGICAL_H * 0.58 + (pseudo(i, 42) - 0.5) * 16;
      emberVx[i] = (pseudo(i, 43) - 0.5) * 26;
      emberVy[i] = -28 - pseudo(i, 44) * 34;
    }

    const MAX_FALL_PETALS = 7;
    const petalX = new Float32Array(MAX_FALL_PETALS);
    const petalY = new Float32Array(MAX_FALL_PETALS);
    const petalVx = new Float32Array(MAX_FALL_PETALS);
    const petalVy = new Float32Array(MAX_FALL_PETALS);
    const petalPhase = new Float32Array(MAX_FALL_PETALS);
    for (let i = 0; i < MAX_FALL_PETALS; i++) {
      petalX[i] = 74 + pseudo(i, 51) * (LOGICAL_W - 148);
      petalY[i] = 150 + pseudo(i, 52) * 250;
      petalVx[i] = -6 + pseudo(i, 53) * 12;
      petalVy[i] = 14 + pseudo(i, 54) * 10;
      petalPhase[i] = pseudo(i, 55) * Math.PI * 2;
    }

    // Preallocated morph sample points from actual rendered letter characters & envelope seams
    const MORPH_COUNT = 260;
    const morphSrcX = new Float32Array(MORPH_COUNT);
    const morphSrcY = new Float32Array(MORPH_COUNT);
    const morphTheta = new Float32Array(MORPH_COUNT);
    const morphRad = new Float32Array(MORPH_COUNT);
    const morphStream = new Uint8Array(MORPH_COUNT);
    const morphRowNorm = new Float32Array(MORPH_COUNT);
    const morphGlyphIdx = new Uint8Array(MORPH_COUNT);
    const morphIsLetter = new Uint8Array(MORPH_COUNT);
    const roseCx = LOGICAL_W * 0.5;
    const roseCy = LOGICAL_H * 0.37;
    const envCx = LOGICAL_W * 0.5;
    const envCy = LOGICAL_H * 0.58;
    const settledPaperTop = envCy - 70 + 8 - 114;

    let morphLen = 0;
    const pushMorphSample = (sx: number, sy: number, gIdx: number, isLetter: number) => {
      if (morphLen >= MORPH_COUNT) return;
      morphSrcX[morphLen] = sx;
      morphSrcY[morphLen] = sy;
      morphTheta[morphLen] = Math.atan2(sy - roseCy, sx - roseCx);
      morphRad[morphLen] = Math.hypot(sx - roseCx, sy - roseCy);
      morphStream[morphLen] = morphLen % 2;
      morphRowNorm[morphLen] = clamp01((sy - settledPaperTop) / 184);
      morphGlyphIdx[morphLen] = gIdx;
      morphIsLetter[morphLen] = isLetter;
      morphLen++;
    };

    const sampleTextLine = (text: string, font: string, centerY: number) => {
      ctx.save();
      ctx.font = font;
      const totalW = ctx.measureText(text).width;
      let cursorX = envCx - totalW * 0.5;
      for (const ch of text) {
        const chW = ctx.measureText(ch).width;
        if (ch.trim()) {
          pushMorphSample(cursorX + chW * 0.5, centerY, registerChar(ch), 1);
        }
        cursorX += chW;
      }
      ctx.restore();
    };

    // 1. Sample every rendered character of the salutation & opening excerpt
    sampleTextLine(salutation, 'italic 600 14px Georgia, "Times New Roman", serif', settledPaperTop + 28);
    excerptLines.forEach((line, idx) => {
      sampleTextLine(line, '500 11.5px Georgia, "Times New Roman", serif', settledPaperTop + 52 + idx * 17);
    });

    // 2. Sample letter top border (~) and envelope structural seams (=, #, /, \)
    const hwMorph = 115;
    const hhMorph = 70;
    const paperWMorph = hwMorph * 1.54;
    for (let px = envCx - paperWMorph * 0.46; px <= envCx + paperWMorph * 0.46; px += CELL * 2) {
      pushMorphSample(px, settledPaperTop + 6, glyphIdx("~"), 1);
    }
    for (let i = morphLen; i < MORPH_COUNT; i++) {
      const side = i % 4;
      let sx = envCx;
      let sy = envCy;
      let g = glyphIdx("=");
      if (side === 0) {
        sx = envCx - hwMorph + pseudo(i, 61) * hwMorph * 2;
        sy = envCy - hhMorph + (i % 2) * (hhMorph * 2);
        g = glyphIdx("=");
      } else if (side === 1) {
        sx = envCx + (i % 2 === 0 ? -hwMorph : hwMorph);
        sy = envCy - hhMorph + pseudo(i, 62) * hhMorph * 2;
        g = glyphIdx("#");
      } else {
        const tSeam = pseudo(i, 63);
        const sign = side === 2 ? -1 : 1;
        sx = envCx + sign * tSeam * hwMorph;
        sy = envCy + hhMorph * (1 - tSeam);
        g = sign < 0 ? glyphIdx("/") : glyphIdx("\\");
      }
      pushMorphSample(sx, sy, g, 0);
    }

    let rafId = 0;
    let lastTime = performance.now();
    const startTime = lastTime;
    let lastStage: RoseStage = prefersReduced ? "bloomed" : "atmosphere";
    let perfSum = 0;
    let perfFrames = 0;

    const drawVolumetricRose = (
      elapsedSec: number,
      bloomT: number,
      stemT: number,
      lightAngle: number,
    ) => {
      const stemBottom = LOGICAL_H * 0.88;
      const stemTop = roseCy + 42;
      const curStemTop = stemBottom - (stemBottom - stemTop) * stemT;

      const lx = Math.cos(lightAngle);
      const ly = Math.sin(lightAngle) - 0.35;
      const lz = 0.72;
      const lLen = Math.hypot(lx, ly, lz);
      const nlx = lx / lLen;
      const nly = ly / lLen;
      const nlz = lz / lLen;

      for (let row = 0; row < ROWS; row++) {
        const py = row * CELL + CELL * 0.5;
        for (let col = 0; col < COLS; col++) {
          const px = col * CELL + CELL * 0.5;

          const dx = px - roseCx;
          const dy = py - roseCy;
          const rho = Math.hypot(dx, dy);
          const theta = Math.atan2(dy, dx);

          // 1. Evaluate 11 cupped SDF lobes back-to-front + logarithmic spiral core
          let hit = false;
          let surfLum = 0;
          let colorIdx = 3;
          let isRim = false;

          if (bloomT > 0.04 && rho < 102 * bloomT) {
            // Core logarithmic spiral
            if (rho < 23 * bloomT) {
              hit = true;
              const spiral = Math.sin(7 * theta + 0.28 * rho);
              surfLum = clamp01(0.28 + 0.34 * (rho / (23 * bloomT)) + 0.24 * spiral);
              colorIdx = surfLum > 0.62 ? 3 : 2;
            }

            // 11 cupped asymmetric lobes
            for (let k = 0; k < PETAL_LOBES.length; k++) {
              const lobe = PETAL_LOBES[k];
              const lobeStart = lobe.band === "inner" ? 0.08 : lobe.band === "mid" ? 0.32 : 0.52;
              const lobeT = clamp01((bloomT - lobeStart) / (1 - lobeStart));
              if (lobeT <= 0.02) continue;

              const rIn = lobe.rIn * lobeT;
              const rOut = lobe.rOut * lobeT;
              // Angle difference wrapped to [-PI, PI]
              let dAng = theta - lobe.angle;
              while (dAng > Math.PI) dAng -= Math.PI * 2;
              while (dAng < -Math.PI) dAng += Math.PI * 2;

              if (Math.abs(dAng) <= lobe.halfW && rho >= rIn * 0.72 && rho <= rOut * 1.08) {
                const uAng = dAng / lobe.halfW;
                const scallop = 1 + 0.08 * Math.cos(uAng * Math.PI * 2);
                const maxR = rOut * scallop * (1 - 0.16 * uAng * uAng);
                const minR = rIn * (0.78 + 0.22 * uAng * uAng);

                if (rho >= minR && rho <= maxR) {
                  const normR = (rho - minR) / Math.max(1, maxR - minR);
                  const nx = Math.cos(theta) * (0.45 + 0.35 * normR) + uAng * 0.32;
                  const ny = Math.sin(theta) * (0.45 + 0.35 * normR) - lobe.curl * normR;
                  const nz = 0.68;
                  const nLen = Math.hypot(nx, ny, nz);
                  const ndotl = Math.max(0, (nx * nlx + ny * nly + nz * nlz) / nLen);

                  // Overlap shadow pocket near inner edge & side folds
                  const pocket = normR < 0.22 ? 0.58 : 1 - 0.24 * Math.abs(uAng);
                  isRim = normR > 0.85 || Math.abs(uAng) > 0.88;
                  surfLum = clamp01((0.2 + 0.76 * ndotl) * pocket + (isRim ? 0.22 : 0));
                  colorIdx = isRim
                    ? lobe.band === "outer"
                      ? 4
                      : 3
                    : lobe.band === "inner"
                      ? 2
                      : surfLum > 0.64
                        ? 4
                        : 3;
                  hit = true;
                }
              }
            }
          }

          if (hit) {
            const g = isRim && surfLum > 0.78 ? glyphIdx("#") : isRim ? glyphIdx("~") : rampGlyphIdx(surfLum);
            stamp(g, colorIdx, px, py, 0.95);
            continue;
          }

          // 2. Calyx sepals (3 flared sepals under rose head)
          const onSepal =
            stemT > 0.72 &&
            dy > 32 &&
            dy < 54 &&
            (Math.abs(dx + (dy - 32) * 0.72) < 2.9 ||
              Math.abs(dx - (dy - 32) * 0.72) < 2.9 ||
              Math.abs(dx) < 2.6);

          // 3. Smooth single-column S-curved stem + 2 angled pointed rose leaves
          const stemX = roseCx + Math.sin((py - stemTop) * 0.018) * 5.2;
          const onStem =
            py >= curStemTop && py <= stemBottom && Math.abs(px - stemX) <= CELL * 0.51;

          // Left leaf angled upward-left
          const lx1 = px - (roseCx - 22);
          const ly1 = py - (roseCy + 114);
          const rot1x = (lx1 * 0.92 - ly1 * 0.39) / 24;
          const rot1y = (lx1 * 0.39 + ly1 * 0.92) / 9.5;
          const onLeaf1 =
            stemT > 0.62 &&
            Math.abs(rot1x) <= 1 &&
            Math.abs(rot1y) <= (1 - rot1x * rot1x) * 0.95 &&
            px < roseCx - 3;
          const onVein1 = onLeaf1 && Math.abs(rot1y) < 0.24;

          // Right leaf angled upward-right
          const lx2 = px - (roseCx + 22);
          const ly2 = py - (roseCy + 140);
          const rot2x = (lx2 * 0.92 + ly2 * 0.39) / 24;
          const rot2y = (-lx2 * 0.39 + ly2 * 0.92) / 9.5;
          const onLeaf2 =
            stemT > 0.74 &&
            Math.abs(rot2x) <= 1 &&
            Math.abs(rot2y) <= (1 - rot2x * rot2x) * 0.95 &&
            px > roseCx + 3;
          const onVein2 = onLeaf2 && Math.abs(rot2y) < 0.24;

          if (onSepal) {
            stamp(dx < -2 ? glyphIdx("\\") : dx > 2 ? glyphIdx("/") : glyphIdx("|"), 5, px, py, 0.92);
          } else if (onStem) {
            const slope = Math.cos((py - stemTop) * 0.018) * 5.2 * 0.018;
            const stemGlyph = slope > 0.04 ? "\\" : slope < -0.04 ? "/" : "|";
            stamp(glyphIdx(stemGlyph), 5, px, py, 0.94);
          } else if (onVein1 || onVein2) {
            stamp(glyphIdx(onVein1 ? "\\" : "/"), 1, px, py, 0.74);
          } else if (onLeaf1 || onLeaf2) {
            stamp(glyphIdx("*"), 5, px, py, 0.88);
          }
        }
      }
    };

    const drawFrame = (elapsedSec: number, dt: number) => {
      const t0 = performance.now();
      const curStage = prefersReduced ? "bloomed" : stageFromTime(elapsedSec);
      if (curStage !== lastStage) {
        lastStage = curStage;
        setStage(curStage);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1;

      // Radial Gradient Pass 1: Deep plum-velvet atmosphere
      const bg = ctx.createRadialGradient(
        LOGICAL_W * 0.5,
        LOGICAL_H * 0.4,
        14,
        LOGICAL_W * 0.5,
        LOGICAL_H * 0.45,
        LOGICAL_H * 0.68,
      );
      bg.addColorStop(0, "#24101a");
      bg.addColorStop(0.58, "#170a11");
      bg.addColorStop(1, "#12070d");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Dim starfield slightly during letter reading (Stage 5)
      const starDim = curStage === "letter" ? 0.52 : 1;
      for (let i = 0; i < STARS.length; i++) {
        const s = STARS[i];
        const tw = prefersReduced
          ? s.alpha
          : s.alpha * (0.65 + 0.35 * Math.sin(elapsedSec * s.speed + s.phase));
        stamp(s.glyph, 4, s.x, s.y, tw * starDim);
      }

      // Subtle camera push-in (Stages 3..6) and pan up during flap opening
      const camZoom =
        prefersReduced
          ? 1
          : elapsedSec < 3.4
            ? 1
            : elapsedSec < 5.2
              ? 1 + 0.03 * smoothstep(3.4, 4.6, elapsedSec)
              : elapsedSec < 12.2
                ? 1.03
                : 1.03 - 0.03 * smoothstep(12.2, 14.4, elapsedSec);
      const camPanY =
        prefersReduced
          ? 0
          : elapsedSec < 5.2
            ? 0
            : elapsedSec < 9.4
              ? 10 * smoothstep(5.2, 6.4, elapsedSec)
              : 10 * (1 - smoothstep(9.4, 11.4, elapsedSec));

      ctx.save();
      ctx.translate(LOGICAL_W * 0.5, LOGICAL_H * 0.46 - camPanY);
      ctx.scale(camZoom, camZoom);
      ctx.translate(-LOGICAL_W * 0.5, -LOGICAL_H * 0.46);

      // Radial Gradient Pass 2: Contextual focal bloom (atmosphere seed, seal heartbeat, or rose halo)
      if (elapsedSec < 1.5 && !prefersReduced) {
        const seedAlpha = 0.24 * Math.sin((elapsedSec / 1.4) * Math.PI);
        const seed = ctx.createRadialGradient(envCx, envCy, 2, envCx, envCy, 56);
        seed.addColorStop(0, `rgba(250, 208, 223, ${seedAlpha.toFixed(3)})`);
        seed.addColorStop(1, "rgba(250, 208, 223, 0)");
        ctx.fillStyle = seed;
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      } else if (elapsedSec >= 3.4 && elapsedSec < 6.4 && !prefersReduced) {
        const beat1 = Math.exp(-Math.pow((elapsedSec - 3.95) * 6, 2));
        const beat2 = Math.exp(-Math.pow((elapsedSec - 4.45) * 6, 2));
        const sealGlowAlpha = 0.14 + 0.22 * (beat1 + beat2);
        const sg = ctx.createRadialGradient(envCx, envCy, 4, envCx, envCy, 86);
        sg.addColorStop(0, `rgba(217, 79, 120, ${sealGlowAlpha.toFixed(3)})`);
        sg.addColorStop(1, "rgba(217, 79, 120, 0)");
        ctx.fillStyle = sg;
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      } else if (elapsedSec >= 10.8 || prefersReduced) {
        const haloT = prefersReduced ? 1 : smoothstep(10.8, 13.8, elapsedSec);
        const breath = prefersReduced ? 0.28 : 0.24 + 0.06 * Math.sin(elapsedSec * 1.1);
        const rg = ctx.createRadialGradient(roseCx, roseCy, 8, roseCx, roseCy, 134 * (0.45 + 0.55 * haloT));
        rg.addColorStop(0, `rgba(217, 79, 120, ${(breath * haloT).toFixed(3)})`);
        rg.addColorStop(0.55, `rgba(159, 46, 82, ${(breath * 0.45 * haloT).toFixed(3)})`);
        rg.addColorStop(1, "rgba(159, 46, 82, 0)");
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      }

      // STAGE 1: Inward gathering motes (0.00 - 1.40s)
      if (elapsedSec < 1.45 && !prefersReduced) {
        const gT = smoothstep(0.0, 1.4, elapsedSec);
        for (let i = 0; i < INWARD_MOTES.length; i++) {
          const m = INWARD_MOTES[i];
          const mx = m.startX + (envCx - m.startX) * gT + Math.sin(gT * Math.PI) * m.curve;
          const my = m.startY + (envCy - m.startY) * gT;
          stamp(m.glyph, 0, mx, my, 0.85 * (1 - smoothstep(1.15, 1.45, elapsedSec)));
        }
        if (elapsedSec > 0.35) {
          stamp(glyphIdx("@"), 4, envCx, envCy, smoothstep(0.35, 1.1, elapsedSec));
        }
      }

      // STAGES 2..5: Envelope, Wax Seal, Flap Opening & Rising Letter (1.40 - 9.40s)
      if (elapsedSec >= 1.35 && elapsedSec < 9.4 && !prefersReduced) {
        const hw = 115;
        const hh = 70;
        const radialReveal = smoothstep(1.4, 2.5, elapsedSec);
        const shimmerSweep = (elapsedSec - 2.5) / 0.9;
        const sealCoalesce = smoothstep(3.4, 3.9, elapsedSec);
        const beatScale =
          1 +
          0.12 * Math.exp(-Math.pow((elapsedSec - 3.95) * 7, 2)) +
          0.12 * Math.exp(-Math.pow((elapsedSec - 4.45) * 7, 2));
        const flapOpen = smoothstep(5.2, 6.45, elapsedSec);
        const tipV = -1 + 1.02 * Math.cos(flapOpen * Math.PI);
        const rise = smoothstep(6.6, 7.6, elapsedSec);
        const paperW = hw * 1.54;
        const paperH = 122;
        const paperTop = envCy - hh + 8 - 114 * rise;

        // Rising cream letter card behind front pocket (Stage 5)
        if (rise > 0.03) {
          const clipTop = Math.min(paperTop, envCy - hh);
          ctx.save();
          ctx.beginPath();
          ctx.rect(envCx - paperW * 0.5, clipTop, paperW, envCy - clipTop);
          ctx.clip();

          ctx.globalAlpha = 0.96;
          ctx.fillStyle = "#fff7ee";
          ctx.fillRect(envCx - paperW * 0.5, paperTop, paperW, paperH);
          ctx.globalAlpha = 1;

          ctx.strokeStyle = "rgba(232, 198, 184, 0.5)";
          ctx.lineWidth = 1;
          for (let ly = paperTop + 18; ly < paperTop + paperH; ly += 16) {
            ctx.beginPath();
            ctx.moveTo(envCx - paperW * 0.44, ly);
            ctx.lineTo(envCx + paperW * 0.44, ly);
            ctx.stroke();
          }

          // ASCII paper border glyphs (+ - | ~)
          for (let px = envCx - paperW * 0.46; px <= envCx + paperW * 0.46; px += CELL * 1.5) {
            stamp(glyphIdx("~"), 2, px, paperTop + 6, 0.65);
          }

          // Real FINAL_BIRTHDAY_MESSAGE_CONTENT salutation & opening excerpt
          const textAlpha = smoothstep(7.25, 7.9, elapsedSec);
          if (textAlpha > 0.02) {
            ctx.globalAlpha = textAlpha;
            ctx.fillStyle = "#462332";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.font = 'italic 600 14px Georgia, "Times New Roman", serif';
            ctx.fillText(salutation, envCx, paperTop + 28);
            ctx.font = '500 11.5px Georgia, "Times New Roman", serif';
            excerptLines.forEach((line, idx) => {
              ctx.fillText(line, envCx, paperTop + 52 + idx * 17);
            });
          }
          ctx.restore();
        }

        // Envelope & wax seal ASCII grid
        for (let row = 0; row < ROWS; row++) {
          const py = row * CELL + CELL * 0.5;
          for (let col = 0; col < COLS; col++) {
            const px = col * CELL + CELL * 0.5;
            const u = (px - envCx) / hw;
            const v = (py - envCy) / hh;
            if (Math.abs(u) > 1.04 || Math.abs(v) > 2.15) continue;

            const distNorm = Math.hypot(u, v) / 1.42;
            if (distNorm > radialReveal) continue;

            const inEnvRect = Math.abs(u) <= 1 && Math.abs(v) <= 1;
            const flapEdgeV = -1 + (tipV + 1) * (1 - Math.abs(u));
            const inFlap =
              Math.abs(u) <= 1 &&
              (tipV >= -1
                ? v >= -1 && v <= flapEdgeV
                : v <= -1 && v >= flapEdgeV);

            // Heart seal
            const hx = (px - envCx) / (17 * beatScale);
            const hy = -(py - (envCy + 2)) / (17 * beatScale);
            const heartEq =
              Math.pow(hx * hx + hy * hy - 0.64, 3) - hx * hx * hy * hy * hy;
            const inSeal =
              sealCoalesce > 0.05 &&
              heartEq <= 0 &&
              Math.hypot(hx, hy) <= sealCoalesce * 1.15 &&
              flapOpen < 0.18;

            if (inSeal) {
              const highlight = hx < 0 && hy > 0.1;
              const rim = heartEq > -0.14;
              stamp(
                rim ? glyphIdx("*") : glyphIdx("@"),
                highlight ? 4 : rim ? 2 : 3,
                px,
                py,
                0.96,
              );
            } else if (inFlap) {
              const onEdge = Math.abs(v - flapEdgeV) < 0.085;
              const lining = flapOpen > 0.48;
              stamp(
                onEdge ? (u < 0 ? glyphIdx("\\") : glyphIdx("/")) : lining ? glyphIdx("&") : glyphIdx("-"),
                lining ? 2 : onEdge ? 1 : 0,
                px,
                py,
                lining ? 0.92 : onEdge ? 0.92 : 0.45,
              );
            } else if (inEnvRect) {
              const coveredByPaper =
                rise > 0.03 &&
                Math.abs(px - envCx) < paperW * 0.5 &&
                py < envCy &&
                py >= paperTop;
              if (!coveredByPaper) {
                const topBottom = Math.abs(v) > 0.9;
                const leftRight = Math.abs(u) > 0.93;
                const seam = v > 0 && Math.abs(Math.abs(u) - (1 - v)) < 0.075;
                const shimmer =
                  elapsedSec >= 2.5 &&
                  elapsedSec < 3.4 &&
                  Math.abs(u + v - (shimmerSweep * 2 - 1)) < 0.18;
                const g = topBottom
                  ? glyphIdx("=")
                  : leftRight
                    ? glyphIdx("#")
                    : seam
                      ? u < 0
                        ? glyphIdx("/")
                        : glyphIdx("\\")
                      : glyphIdx(".");
                stamp(g, shimmer ? 1 : 0, px, py, topBottom || leftRight || seam ? 0.92 : 0.42);
              }
            }
          }
        }

        // Wax seal embers drifting up during Stage 4 opening
        if (elapsedSec >= 5.2 && elapsedSec < 6.6) {
          const eT = (elapsedSec - 5.2) / 1.4;
          for (let i = 0; i < MAX_EMBERS; i++) {
            const ex = emberX[i] + emberVx[i] * eT;
            const ey = emberY[i] + emberVy[i] * eT;
            stamp(glyphIdx("*"), 3, ex, ey, 0.9 * (1 - eT));
          }
        }
      }

      // STAGE 6: Continuous Letter-to-Rose Transformation (9.40 - 12.20s)
      if (elapsedSec >= 9.4 && elapsedSec < 12.2 && !prefersReduced) {
        const localT = elapsedSec - 9.4; // 0 .. 2.8s
        const cardFade = 1 - smoothstep(0.0, 0.42, localT);
        const streamProgress = clamp01((localT - 0.12) / 2.25);
        const budScale = smoothstep(1.05, 2.45, localT);
        const stemDraw = smoothstep(1.65, 2.65, localT);

        // Softly dissolving letter card paper behind detaching characters
        if (cardFade > 0.02) {
          const hw = 115;
          const paperW = hw * 1.54;
          const paperH = 122;
          ctx.save();
          ctx.globalAlpha = 0.88 * cardFade;
          ctx.fillStyle = "#fff7ee";
          ctx.fillRect(envCx - paperW * 0.5, settledPaperTop, paperW, paperH);
          ctx.restore();
        }

        // Twin spiral streams from actual letter characters & envelope seams into rose bud
        for (let i = 0; i < morphLen; i++) {
          const delay = (1 - morphRowNorm[i]) * 0.24;
          const u = clamp01((streamProgress - delay) / 0.76);
          const dir = morphStream[i] === 0 ? 1 : -1;
          const curTheta = morphTheta[i] + dir * u * 2.85 * Math.PI;
          const curRad = morphRad[i] * Math.pow(1 - u, 0.92);
          const px = u <= 0.001 ? morphSrcX[i] : roseCx + Math.cos(curTheta) * curRad;
          const py = u <= 0.001 ? morphSrcY[i] : roseCy + Math.sin(curTheta) * curRad;
          const colorIdx = morphIsLetter[i]
            ? u < 0.35
              ? 1
              : u < 0.72
                ? 4
                : 2
            : u < 0.35
              ? 0
              : u < 0.72
                ? 3
                : 2;
          stamp(
            morphGlyphIdx[i],
            colorIdx,
            px,
            py,
            0.94 * (1 - smoothstep(2.15, 2.78, localT)),
          );
        }

        // Emerging crimson bud & sage stem/leaves overlapping spiral convergence
        if (budScale > 0.03) {
          drawVolumetricRose(elapsedSec, budScale * 0.32, stemDraw * 0.88, elapsedSec * 0.6);
        }
      }

      // STAGES 7 & 8: Grand Volumetric SDF Rose Formation & Finale (12.20s+)
      if (elapsedSec >= 12.2 || prefersReduced) {
        const bloomT = prefersReduced
          ? 1
          : 0.32 + 0.68 * smoothstep(12.2, 15.6, elapsedSec);
        const stemT = prefersReduced
          ? 1
          : 0.88 + 0.12 * smoothstep(12.2, 14.2, elapsedSec);
        const lightAngle = prefersReduced ? -0.6 : elapsedSec * 0.62;
        drawVolumetricRose(elapsedSec, bloomT, stemT, lightAngle);

        // Stage 8: 6-8 subtle falling ASCII blush petals
        if (curStage === "bloomed" && !prefersReduced) {
          for (let i = 0; i < MAX_FALL_PETALS; i++) {
            petalX[i] += (petalVx[i] + Math.sin(elapsedSec * 1.4 + petalPhase[i]) * 8) * dt;
            petalY[i] += petalVy[i] * dt;
            if (petalY[i] > LOGICAL_H - 12) {
              petalY[i] = roseCy + 18;
              petalX[i] = 74 + pseudo(i + Math.floor(elapsedSec), 71) * (LOGICAL_W - 148);
            }
            stamp(i % 2 === 0 ? glyphIdx("~") : glyphIdx("*"), 4, petalX[i], petalY[i], 0.78);
          }
        }
      }

      ctx.restore();
      ctx.globalAlpha = 1;

      const drawMs = performance.now() - t0;
      perfSum += drawMs;
      perfFrames += 1;
      (window as unknown as Record<string, unknown>).__ascu_rose_perf = {
        avgDrawMs: Number((perfSum / perfFrames).toFixed(2)),
        frameCount: perfFrames,
      };
    };

    if (prefersReduced) {
      drawFrame(16.0, 0);
      return () => {
        (window as unknown as Record<string, unknown>).__ascu_rose_perf = undefined;
      };
    }

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const elapsedSec = (now - startTime) / 1000;
      drawFrame(elapsedSec, dt);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      (window as unknown as Record<string, unknown>).__ascu_rose_perf = undefined;
    };
  }, [excerptLines, prefersReduced, runId, salutation]);

  const handleReplay = () => {
    setStage(prefersReduced ? "bloomed" : "atmosphere");
    setRunId((prev) => prev + 1);
  };

  return (
    <div className="flex flex-col items-center rounded-[1.75rem] border border-rose-400/25 bg-[#12070d] p-3 shadow-[0_24px_60px_-24px_rgba(70,35,50,0.55)]">
      <div className="relative w-full max-w-[340px] overflow-hidden rounded-2xl border border-rose-300/15 bg-[#12070d]">
        <canvas
          ref={canvasRef}
          data-rose-stage={stage}
          aria-label="Animated ASCII rose blooming from a sealed letter"
          className="block aspect-[340/460] w-full"
        />
      </div>

      <div className="mt-3 flex w-full max-w-[340px] items-center justify-between gap-2 px-1 text-[11px] text-blush-200/80">
        <span className="inline-flex items-center gap-1.5 font-medium uppercase tracking-[0.18em]">
          <Sparkles className="h-3 w-3 text-rose-400" aria-hidden="true" />
          {stageLabel(stage)}
        </span>
        {!prefersReduced ? (
          <button
            type="button"
            onClick={handleReplay}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-300/25 bg-white/10 px-4 py-2 text-[11px] font-medium text-cream-50 transition hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Replay bloom
          </button>
        ) : null}
      </div>
    </div>
  );
}
