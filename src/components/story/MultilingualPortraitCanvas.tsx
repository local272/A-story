"use client";

import { useEffect, useRef, useState } from "react";

interface MultilingualPortraitCanvasProps {
  photoUrl?: string | null;
  prefersReduced: boolean;
}

interface LangPhrase {
  lang: string;
  text: string;
}

const PHRASES_60: LangPhrase[] = [
  { lang: "English", text: "I love you" },
  { lang: "Italian", text: "Ti amo" },
  { lang: "French", text: "Je t'aime" },
  { lang: "Spanish", text: "Te quiero" },
  { lang: "Hindi", text: "मुझे तुमसे प्यार है" },
  { lang: "Polish", text: "Kocham cię" },
  { lang: "Korean", text: "사랑해" },
  { lang: "Icelandic", text: "Ég elska þig" },
  { lang: "Filipino", text: "Mahal kita" },
  { lang: "Marathi", text: "मी तुझ्यावर प्रेम करतो" },
  { lang: "Japanese", text: "愛してる" },
  { lang: "Portuguese", text: "Eu te amo" },
  { lang: "German", text: "Ich liebe dich" },
  { lang: "Dutch", text: "Ik hou van jou" },
  { lang: "Swedish", text: "Jag älskar dig" },
  { lang: "Norwegian", text: "Jeg elsker deg" },
  { lang: "Danish", text: "Jeg elsker dig" },
  { lang: "Finnish", text: "Rakastan sinua" },
  { lang: "Czech", text: "Miluji tě" },
  { lang: "Slovak", text: "Ľúbim ťa" },
  { lang: "Turkish", text: "Seni seviyorum" },
  { lang: "Greek", text: "Σ' αγαπώ" },
  { lang: "Arabic", text: "أحبك" },
  { lang: "Hebrew", text: "אני אוהב אותך" },
  { lang: "Indonesian", text: "Aku cinta kamu" },
  { lang: "Malay", text: "Saya cinta kamu" },
  { lang: "Vietnamese", text: "Anh yêu em" },
  { lang: "Thai", text: "ฉันรักเธอ" },
  { lang: "Mandarin", text: "我爱你" },
  { lang: "Cantonese", text: "我愛你" },
  { lang: "Russian", text: "Я люблю тебя" },
  { lang: "Ukrainian", text: "Я тебе кохаю" },
  { lang: "Romanian", text: "Te iubesc" },
  { lang: "Hungarian", text: "Szeretlek" },
  { lang: "Croatian", text: "Volim te" },
  { lang: "Serbian", text: "Волим те" },
  { lang: "Bulgarian", text: "Обичам те" },
  { lang: "Lithuanian", text: "Aš tave myliu" },
  { lang: "Latvian", text: "Es tevi mīlu" },
  { lang: "Estonian", text: "Ma armastan sind" },
  { lang: "Irish", text: "Is breá liom tú" },
  { lang: "Welsh", text: "Rwy'n dy garu di" },
  { lang: "Scottish", text: "Tha gaol agam ort" },
  { lang: "Swahili", text: "Nakupenda" },
  { lang: "Zulu", text: "Ngiyakuthanda" },
  { lang: "Amharic", text: "እወድሻለሁ" },
  { lang: "Persian", text: "دوستت دارم" },
  { lang: "Urdu", text: "میں تم سے پیار کرتا ہوں" },
  { lang: "Bengali", text: "আমি তোমায় ভালোবাসি" },
  { lang: "Tamil", text: "நான் உன்னை காதலிக்கிறேன்" },
  { lang: "Telugu", text: "నేను నిన్ను ప్రేమిస్తున్నాను" },
  { lang: "Kannada", text: "ನಾನು ನಿನ್ನನ್ನು ಪ್ರೀತಿಸುತ್ತೇನೆ" },
  { lang: "Malayalam", text: "ഞാൻ നിന്നെ സ്നേഹിക്കുന്നു" },
  { lang: "Gujarati", text: "હું તને પ્રેમ કરું છું" },
  { lang: "Punjabi", text: "ਮੈਂ ਤੈਨੂੰ ਪਿਆਰ ਕਰਦਾ ਹਾਂ" },
  { lang: "Nepali", text: "म तिमीलाई माया गर्छु" },
  { lang: "Sinhala", text: "මම ඔයාට ආදරෙයි" },
  { lang: "Georgian", text: "მიყვარხარ" },
  { lang: "Armenian", text: "Ես քեզ սիրում եմ" },
  { lang: "Latin", text: "Te amo" },
];

const CODE_LINES = [
  "type('I love you')",
  "const words = inEveryLanguage(60)",
  "camera.pullOut({ slowly: true })",
  "words.turnInto(herPhoto)",
  "touch(eyes, smile, pearl).glow()",
  "send(herLink)",
];

const GRID_COLS = 64;
const GRID_ROWS = 76;

function buildProceduralPortrait(): Float32Array {
  const lum = new Float32Array(GRID_COLS * GRID_ROWS);
  for (let r = 0; r < GRID_ROWS; r++) {
    const ny = (r / (GRID_ROWS - 1)) * 2 - 1; // -1..1
    for (let c = 0; c < GRID_COLS; c++) {
      const nx = (c / (GRID_COLS - 1)) * 2 - 1; // -1..1

      // Soft studio backdrop gradient
      let v = 0.08 + 0.06 * (1 - Math.hypot(nx, ny * 0.8));

      // Hair silhouette (outer frame)
      const hairDist = Math.hypot(nx * 1.15, (ny + 0.04) * 0.92);
      if (hairDist < 0.78 && ny > -0.82 && ny < 0.78) {
        v = Math.max(v, 0.22 + 0.1 * Math.sin(nx * 14 + ny * 6));
      }

      // Face oval
      const faceDist = Math.hypot(nx * 1.55, (ny + 0.06) * 1.18);
      if (faceDist < 0.72) {
        const shade = Math.max(0, 1 - faceDist / 0.72);
        const cheekLight = Math.exp(-((nx - 0.12) ** 2 + (ny + 0.02) ** 2) * 5.2);
        v = 0.36 + 0.42 * Math.pow(shade, 0.65) + 0.16 * cheekLight;
      }

      // Left & right eyes
      const eyeL = Math.hypot((nx + 0.16) * 2.8, (ny + 0.14) * 5.2);
      const eyeR = Math.hypot((nx - 0.16) * 2.8, (ny + 0.14) * 5.2);
      if (eyeL < 0.22 || eyeR < 0.22) {
        v *= 0.42;
      }
      if (
        Math.hypot((nx + 0.15) * 8, (ny + 0.15) * 8) < 0.12 ||
        Math.hypot((nx - 0.17) * 8, (ny + 0.15) * 8) < 0.12
      ) {
        v = 0.96; // eye catchlight
      }

      // Nose bridge highlight
      if (Math.abs(nx) < 0.05 && ny > -0.14 && ny < 0.14) {
        v = Math.min(1, v + 0.14);
      }

      // Warm smile arc
      const smileY = 0.24 + 0.35 * nx * nx;
      if (Math.abs(ny - smileY) < 0.045 && Math.abs(nx) < 0.21) {
        v = Math.min(0.92, v + 0.18);
      }

      // Pearl earring highlight
      const pearlDist = Math.hypot((nx + 0.44) * 2.2, (ny - 0.28) * 2.2);
      if (pearlDist < 0.12) {
        v = 0.98;
      }

      // Shoulders
      if (ny > 0.54 && Math.abs(nx) < 0.68) {
        v = Math.max(v, 0.28 * (1 - Math.abs(nx) * 0.7));
      }

      lum[r * GRID_COLS + c] = Math.max(0.05, Math.min(1, v));
    }
  }
  return lum;
}

function sampleImageLuminance(img: HTMLImageElement): Float32Array | null {
  try {
    const off = document.createElement("canvas");
    off.width = GRID_COLS;
    off.height = GRID_ROWS;
    const octx = off.getContext("2d");
    if (!octx) return null;

    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih) return null;

    // Cover-crop into GRID_COLS x GRID_ROWS
    const targetAspect = GRID_COLS / GRID_ROWS;
    const imgAspect = iw / ih;
    let sx = 0;
    let sy = 0;
    let sw = iw;
    let sh = ih;
    if (imgAspect > targetAspect) {
      sw = ih * targetAspect;
      sx = (iw - sw) / 2;
    } else {
      sh = iw / targetAspect;
      sy = (ih - sh) / 2;
    }

    octx.drawImage(img, sx, sy, sw, sh, 0, 0, GRID_COLS, GRID_ROWS);
    const pixels = octx.getImageData(0, 0, GRID_COLS, GRID_ROWS).data;
    const lum = new Float32Array(GRID_COLS * GRID_ROWS);
    for (let i = 0; i < GRID_COLS * GRID_ROWS; i++) {
      const r = pixels[i * 4];
      const g = pixels[i * 4 + 1];
      const b = pixels[i * 4 + 2];
      const norm = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      // Boost contrast gently so text mosaic reads crisply
      lum[i] = Math.max(0.06, Math.min(1, Math.pow(norm, 0.85)));
    }
    return lum;
  } catch {
    return null;
  }
}

export function MultilingualPortraitCanvas({
  photoUrl,
  prefersReduced,
}: MultilingualPortraitCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0.5,
    y: 0.42,
    active: false,
  });
  const [phaseInfo, setPhaseInfo] = useState({
    count: prefersReduced ? 14442 : 87,
    caption: prefersReduced ? "until it became you" : "he wrote \"I love you\" in 60 languages",
    codeIndex: prefersReduced ? 5 : 1,
    activeLang: "Icelandic",
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let lumMap = buildProceduralPortrait();
    let cancelled = false;

    if (photoUrl) {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        if (cancelled) return;
        const sampled = sampleImageLuminance(img);
        if (sampled) lumMap = sampled;
      };
      img.src = photoUrl;
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const startMs = performance.now();
    let rafId = 0;
    let lastUiUpdate = 0;

    const renderFrame = (now: number) => {
      if (cancelled) return;
      const elapsed = prefersReduced ? 9.5 : (now - startMs) / 1000;
      const w = window.innerWidth;
      const h = window.innerHeight;

      // Dark warm sepia background
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
      bg.addColorStop(0, "#241317");
      bg.addColorStop(0.55, "#150a0d");
      bg.addColorStop(1, "#090406");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Phase progress: 0..3.5s pullout, 3.5..7.5s portrait resolve, 7.5s+ interactive spotlights
      const pullT = Math.min(1, elapsed / 3.6);
      const easePull = 1 - Math.pow(1 - pullT, 3);
      const zoomScale = prefersReduced ? 1 : 9.5 - 8.5 * easePull;
      const morphT = prefersReduced ? 1 : Math.max(0, Math.min(1, (elapsed - 2.4) / 3.2));

      // Spotlight position (auto-glide after 7.5s, or follow pointer)
      let spotX = w * 0.5;
      let spotY = h * 0.42;
      let activeFeature: "eyes" | "smile" | "pearl" = "eyes";
      let activeLang = "Icelandic";

      if (elapsed >= 6.5 || prefersReduced) {
        if (pointerRef.current.active) {
          spotX = pointerRef.current.x * w;
          spotY = pointerRef.current.y * h;
          if (pointerRef.current.y > 0.48) {
            activeFeature = "smile";
            activeLang = "Filipino";
          } else if (pointerRef.current.x < 0.38) {
            activeFeature = "pearl";
            activeLang = "Marathi";
          } else {
            activeFeature = "eyes";
            activeLang = "Icelandic";
          }
        } else {
          const cycle = ((elapsed - 6.5) * 0.32) % 3;
          if (cycle < 1) {
            spotX = w * (0.44 + 0.1 * Math.sin(cycle * Math.PI));
            spotY = h * 0.36;
            activeFeature = "eyes";
            activeLang = "Icelandic";
          } else if (cycle < 2) {
            spotX = w * 0.5;
            spotY = h * 0.52;
            activeFeature = "smile";
            activeLang = "Filipino";
          } else {
            spotX = w * 0.34;
            spotY = h * 0.54;
            activeFeature = "pearl";
            activeLang = "Marathi";
          }
        }
      }

      const spotRadius = Math.min(w, h) * 0.16;

      // Render typographic portrait mosaic
      ctx.save();
      ctx.translate(w * 0.5, h * 0.45);
      ctx.scale(zoomScale, zoomScale);
      ctx.translate(-w * 0.5, -h * 0.45);

      const portraitW = Math.min(w * 0.88, 660);
      const portraitH = Math.min(h * 0.68, 620);
      const originX = (w - portraitW) * 0.5;
      const originY = Math.max(58, (h - portraitH) * 0.38);
      const cellH = portraitH / GRID_ROWS;
      const fontSize = Math.max(7.5, Math.min(11.5, cellH * 1.15));

      ctx.font = `500 ${fontSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";

      for (let r = 0; r < GRID_ROWS; r++) {
        const y = originY + (r + 0.5) * cellH;
        let xCursor = originX;
        let phraseIdx = (r * 7) % PHRASES_60.length;

        while (xCursor < originX + portraitW - 8) {
          const phrase = PHRASES_60[phraseIdx % PHRASES_60.length].text;
          const col = Math.max(
            0,
            Math.min(GRID_COLS - 1, Math.floor(((xCursor - originX) / portraitW) * GRID_COLS)),
          );
          const targetLum = lumMap[r * GRID_COLS + col];
          const baseLum = 0.32 + 0.25 * ((phraseIdx % 3) / 2);
          const lum = baseLum * (1 - morphT) + targetLum * morphT;

          // Distance from spotlight in screen coordinates
          const screenX = (xCursor - w * 0.5) * zoomScale + w * 0.5;
          const screenY = (y - h * 0.45) * zoomScale + h * 0.45;
          const dist = Math.hypot(screenX - spotX, screenY - spotY);
          const inSpot = elapsed >= 6.5 && dist < spotRadius;
          const boost = inSpot ? (1 - dist / spotRadius) * 0.45 : 0;

          const alpha = Math.min(1, 0.14 + lum * 0.78 + boost);
          if (inSpot && activeFeature === "smile") {
            ctx.fillStyle = `rgba(244, 134, 162, ${alpha})`;
          } else {
            const warmG = Math.round(182 + lum * 52);
            const warmB = Math.round(145 + lum * 58);
            ctx.fillStyle = `rgba(255, ${warmG}, ${warmB}, ${alpha})`;
          }

          ctx.fillText(phrase, xCursor, y);
          xCursor += Math.max(24, phrase.length * fontSize * 0.56 + 6);
          phraseIdx += 3;
        }
      }

      // Opening hero phrase fade-out during pull-out
      if (elapsed < 2.2 && !prefersReduced) {
        const heroAlpha = Math.max(0, 1 - elapsed / 1.8);
        ctx.save();
        ctx.textAlign = "center";
        ctx.font = `600 ${Math.round(Math.min(w * 0.08, 46))}px Georgia, serif`;
        ctx.shadowColor = "rgba(255, 198, 135, 0.85)";
        ctx.shadowBlur = 22;
        ctx.fillStyle = `rgba(255, 240, 224, ${heroAlpha})`;
        ctx.fillText("I love you", w * 0.5, h * 0.45);
        ctx.restore();
      }
      ctx.restore();

      // Spotlight ring & floating language pill in Phase C
      if (elapsed >= 6.5 || prefersReduced) {
        const ringGrad = ctx.createRadialGradient(spotX, spotY, 4, spotX, spotY, spotRadius);
        ringGrad.addColorStop(0, activeFeature === "smile" ? "rgba(244, 134, 162, 0.22)" : "rgba(255, 224, 188, 0.22)");
        ringGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = ringGrad;
        ctx.beginPath();
        ctx.arc(spotX, spotY, spotRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(255, 232, 210, 0.65)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(spotX, spotY, Math.max(16, spotRadius * 0.24), 0, Math.PI * 2);
        ctx.stroke();

        // Floating language pill badge
        const pillY = Math.max(66, spotY - spotRadius * 0.42);
        ctx.font = '600 11px system-ui, -apple-system, sans-serif';
        const pillW = ctx.measureText(activeLang).width + 22;
        ctx.fillStyle = "rgba(24, 12, 16, 0.86)";
        ctx.beginPath();
        ctx.roundRect(spotX - pillW / 2, pillY - 12, pillW, 24, 12);
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 214, 186, 0.45)";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = "#fff1e6";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(activeLang, spotX, pillY);
      }

      if (now - lastUiUpdate > 140) {
        lastUiUpdate = now;
        const count = prefersReduced
          ? 14442
          : Math.min(14442, Math.round(87 + (14442 - 87) * easePull));
        const caption =
          elapsed < 3.5 && !prefersReduced
            ? "he wrote \"I love you\" in 60 languages"
            : "until it became you";
        const codeIndex = prefersReduced
          ? 5
          : Math.min(5, Math.floor(elapsed / 2.2));
        setPhaseInfo((prev) =>
          prev.count === count &&
          prev.caption === caption &&
          prev.codeIndex === codeIndex &&
          prev.activeLang === activeLang
            ? prev
            : { count, caption, codeIndex, activeLang },
        );
      }

      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [photoUrl, prefersReduced]);

  return (
    <div
      className="relative h-full w-full select-none overflow-hidden"
      onPointerMove={(e) => {
        pointerRef.current = {
          x: e.clientX / Math.max(1, window.innerWidth),
          y: e.clientY / Math.max(1, window.innerHeight),
          active: true,
        };
      }}
      onPointerLeave={() => {
        pointerRef.current.active = false;
      }}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />

      {/* Top caption + phrase count */}
      <div className="pointer-events-none absolute inset-x-4 top-16 z-10 flex flex-col items-center text-center sm:top-14">
        <p className="font-display text-lg italic text-cream-50/90 drop-shadow sm:text-2xl">
          {phaseInfo.caption}
        </p>
        <p className="mt-1 text-[11px] uppercase tracking-[0.2em] text-amber-200/75">
          {phaseInfo.count.toLocaleString()} &ldquo;I love you&rdquo;s · 60 languages
        </p>
      </div>

      {/* Compact for-her.ts snippet */}
      <div className="pointer-events-none absolute bottom-24 left-4 z-10 hidden max-w-xs rounded-2xl border border-amber-200/20 bg-black/60 px-3.5 py-2.5 font-mono text-[10px] leading-relaxed text-amber-100/80 backdrop-blur-md sm:block">
        <p className="mb-1 text-[9px] uppercase tracking-[0.18em] text-amber-300/70">
          for-her.ts
        </p>
        {CODE_LINES.slice(0, phaseInfo.codeIndex + 1).map((line, i) => (
          <div key={line} className={i === phaseInfo.codeIndex ? "text-amber-200" : "text-amber-100/60"}>
            <span className="mr-2 text-amber-400/50">{i + 1}</span>
            {line}
          </div>
        ))}
      </div>
    </div>
  );
}
