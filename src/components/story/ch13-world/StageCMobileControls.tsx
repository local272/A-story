"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, FastForward, Flame, Pause, Play, RotateCcw, Smartphone, Sparkles, X } from "lucide-react";
import { StageDMemoryProgressIndicator } from "@/components/story/ch13-world/StageDMemoryProgressIndicator";
import { resolveChapter13Guidance } from "@/lib/ch13-world/guidance";
import type { StageEArrivalPhase } from "@/lib/ch13-world/stage-e-arrival";
import { STAGE_F_CANDLE_COUNT } from "@/lib/ch13-world/stage-f-candles";
import type { StageGWishPhase } from "@/lib/ch13-world/stage-g-wish";
import type { StageHPhase } from "@/lib/ch13-world/stage-h-exhibition";

export interface JoystickVector {
  x: number;
  y: number;
}

interface StageCMobileControlsProps {
  paused: boolean;
  isPortrait: boolean;
  animState: string;
  nearestMemoryOrder?: number | null;
  revealedCount?: number;
  completedCount?: number;
  completedMemoryOrders?: readonly number[];
  arrivalPhase?: StageEArrivalPhase;
  nearLockedArchway?: boolean;
  modalOpen?: boolean;
  insideDestination?: boolean;
  litCandlesCount?: number;
  litCandleIndices?: number[];
  onLightCandle?: (index: number) => void;
  wishPhase?: StageGWishPhase;
  extinguishedCount?: number;
  extinguishedIndices?: number[];
  onExtinguishCandle?: (index: number) => void;
  stageHPhase?: StageHPhase;
  exhibitionVisitedCount?: number;
  onEnterExhibition?: () => void;
  onEnterDedication?: () => void;
  onSkipArrival?: () => void;
  onJoystickChange: (vec: JoystickVector) => void;
  onInteract: () => void;
  onTogglePause: () => void;
  onResetCamera: () => void;
  onReturn?: () => void;
}

const PAD_RADIUS = 44;

/**
 * Accessible HUD & mobile dual-thumb control overlay for Stage C.
 * Left virtual joystick tracks its own pointerId; right canvas remains free
 * for independent multi-touch camera rotation.
 */
export function StageCMobileControls({
  paused,
  isPortrait,
  animState,
  nearestMemoryOrder = null,
  revealedCount = 0,
  completedCount = 0,
  completedMemoryOrders = [],
  arrivalPhase = "locked",
  nearLockedArchway = false,
  modalOpen = false,
  insideDestination = false,
  litCandlesCount = 0,
  litCandleIndices = [],
  onLightCandle,
  wishPhase = "locked",
  extinguishedCount = 0,
  extinguishedIndices = [],
  onExtinguishCandle,
  stageHPhase = "locked",
  exhibitionVisitedCount = 0,
  onEnterExhibition,
  onEnterDedication,
  onSkipArrival,
  onJoystickChange,
  onInteract,
  onTogglePause,
  onResetCamera,
  onReturn,
}: StageCMobileControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<JoystickVector>({ x: 0, y: 0 });
  const [portraitBannerDismissed, setPortraitBannerDismissed] = useState(false);

  const updateStick = (clientX: number, clientY: number) => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(PAD_RADIUS, dist);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0.5 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 0.5 ? Math.sin(angle) * clamped : 0;

    setKnobOffset({ x: kx, y: ky });
    onJoystickChange({
      x: kx / PAD_RADIUS,
      y: ky / PAD_RADIUS,
    });
  };

  const resetStick = () => {
    activePointerRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onJoystickChange({ x: 0, y: 0 });
  };

  const onJoystickChangeRef = useRef(onJoystickChange);
  useEffect(() => {
    onJoystickChangeRef.current = onJoystickChange;
  }, [onJoystickChange]);

  useEffect(() => {
    const clearStick = () => {
      activePointerRef.current = null;
      setKnobOffset({ x: 0, y: 0 });
      onJoystickChangeRef.current({ x: 0, y: 0 });
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") clearStick();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("blur", clearStick);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("blur", clearStick);
    };
  }, []);

  const displayedKnob = paused ? { x: 0, y: 0 } : knobOffset;
  if (stageHPhase === "blackout-fade-in" || stageHPhase === "blackout-hold") {
    return null;
  }
  const litSet = new Set(litCandleIndices);
  const extinguishedSet = new Set(extinguishedIndices);
  const canLightCandles =
    arrivalPhase === "revealed" && insideDestination && wishPhase === "locked";
  const isBlowoutMode =
    arrivalPhase === "revealed" &&
    insideDestination &&
    stageHPhase === "locked" &&
    (wishPhase === "blowing-out" || wishPhase === "completed");
  const allCandlesLit = litCandlesCount >= STAGE_F_CANDLE_COUNT;
  const allCandlesExtinguished = extinguishedCount >= STAGE_F_CANDLE_COUNT;
  const guidance = resolveChapter13Guidance({
    arrivalPhase,
    completedCount,
    completedMemoryOrders,
    nearestMemoryOrder,
    nearLockedArchway,
    insideDestination,
    litCandlesCount,
    wishPhase,
    extinguishedCount,
    stageHPhase,
    modalOpen,
  });

  return (
    <>
      {/* Top action bar + in-flow portrait hint */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col gap-2 p-3 sm:p-4"
        style={{
          paddingTop: "max(0.75rem, env(safe-area-inset-top))",
          paddingLeft: "max(0.75rem, env(safe-area-inset-left))",
          paddingRight: "max(0.75rem, env(safe-area-inset-right))",
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="pointer-events-auto rounded-2xl border border-rose-300/40 bg-white/85 px-3.5 py-2 shadow-sm backdrop-blur-sm">
            <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.18em] text-rose-500">
              {stageHPhase === "dedication"
                ? `Final Dedication · ${animState}`
                : stageHPhase === "exploring"
                  ? `Birthday Memory Reveal · ${exhibitionVisitedCount}/19 Visited · ${animState}`
                  : stageHPhase === "transitioning"
                    ? `Revealing Birthday Memories… · ${animState}`
                    : arrivalPhase === "revealed"
                      ? wishPhase === "completed"
                        ? `19/19 Candles Extinguished · Birthday Wish Complete · ${animState}`
                        : wishPhase === "blowing-out"
                          ? `${extinguishedCount}/19 Candles Extinguished · ${animState}`
                          : wishPhase === "wish-pause"
                            ? `Make a Birthday Wish · 19/19 Candles Lit · ${animState}`
                            : allCandlesLit
                              ? `19/19 Candles Lit · Every wish aglow · ${animState}`
                              : `${litCandlesCount}/19 Candles Lit · ${animState}`
                      : arrivalPhase === "curtain-parting"
                        ? `Grand Arrival · ${animState}`
                        : `Stage E · ${completedCount}/19 Visited · ${revealedCount}/19 Shown · ${animState}`}
            </p>
            <p className="hidden font-sans text-xs text-ink-700 sm:block">
              {stageHPhase === "dedication"
                ? "A quiet final moment held in the dream exhibition"
                : stageHPhase === "exploring"
                  ? `Walk the constellation · Drag rotate · Enter/Space ${nearestMemoryOrder ? `open memory ${nearestMemoryOrder}` : "look around"}`
                  : wishPhase === "completed"
                    ? "Your birthday wish is held in the quiet glow · Enter the Second Memory Exhibition below"
                    : isBlowoutMode && !allCandlesExtinguished
                      ? "Click each candle on the cake or select 1–19 below · Enter/Space extinguishes next candle"
                      : canLightCandles && !allCandlesLit
                        ? "Click a candle on the cake or select 1–19 below · Enter/Space lights next candle"
                        : `WASD/Arrows move · Drag rotate · Scroll zoom · Enter/Space ${nearestMemoryOrder ? `open memory ${nearestMemoryOrder}` : "look around"}`}
            </p>
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
            {onReturn ? (
              <button
                type="button"
                onClick={onReturn}
                aria-label="Return to the Garden"
                data-ch13-return=""
                className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-rose-300/50 bg-white/90 px-3.5 py-2 font-sans text-xs font-medium text-rose-600 shadow-sm backdrop-blur-sm transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/75"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Return to Garden</span>
                <span className="sm:hidden">Garden</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => {
                if (!paused) resetStick();
                onTogglePause();
              }}
              aria-label={paused ? "Resume simulation" : "Pause simulation"}
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-rose-300/50 bg-white/90 px-3.5 py-2 font-sans text-xs font-medium text-ink-800 shadow-sm backdrop-blur-sm transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/75"
            >
              {paused ? (
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{paused ? "Resume" : "Pause"}</span>
            </button>

            {arrivalPhase === "curtain-parting" && onSkipArrival ? (
              <button
                type="button"
                onClick={onSkipArrival}
                aria-label="Skip arrival reveal"
                data-stage-e-skip=""
                className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-rose-300/50 bg-white/90 px-3.5 py-2 font-sans text-xs font-medium text-ink-800 shadow-sm backdrop-blur-sm transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/75"
              >
                <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Skip Reveal</span>
              </button>
            ) : null}

            {stageHPhase === "exploring" && onEnterDedication ? (
              <button
                type="button"
                onClick={onEnterDedication}
                aria-label="Enter final dedication"
                data-stage-h-dedication=""
                className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-rose-300/60 bg-gradient-to-r from-rose-500 to-rose-400 px-3.5 py-2 font-sans text-xs font-semibold text-white shadow-sm transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/80"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Final Dedication</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={onResetCamera}
              aria-label="Reset camera"
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-rose-300/50 bg-white/90 px-3.5 py-2 font-sans text-xs font-medium text-ink-800 shadow-sm backdrop-blur-sm transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/75"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Reset Camera</span>
            </button>
          </div>
        </div>

        {/* 19-Memory Progress Indicator during Stage D / before entering the destination */}
        {stageHPhase === "locked" && !insideDestination && wishPhase === "locked" ? (
          <StageDMemoryProgressIndicator completedOrders={completedMemoryOrders} />
        ) : null}

        {/* Subtle, context-sensitive step-by-step guidance (never blinks, never blocks) */}
        {guidance ? (
          <div
            role="status"
            aria-live="polite"
            data-ch13-guidance=""
            data-guidance-stage={guidance.stage}
            className="pointer-events-none mx-auto max-w-xl rounded-full border border-rose-300/40 bg-white/85 px-4 py-1.5 text-center font-sans text-[11px] font-medium text-ink-800 shadow-sm backdrop-blur-sm transition-opacity duration-300 motion-reduce:transition-none sm:text-xs"
          >
            {guidance.text}
          </div>
        ) : null}

        {/* Soft, non-blocking portrait orientation hint in normal flow */}
        {isPortrait && !portraitBannerDismissed ? (
          <div
            role="status"
            data-portrait-hint=""
            className="pointer-events-auto mx-auto flex w-full max-w-sm items-center justify-between gap-2 rounded-2xl border border-rose-300/45 bg-white/90 px-3.5 py-2 text-xs text-ink-700 shadow-sm backdrop-blur-sm"
          >
            <span className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 shrink-0 text-rose-500" aria-hidden="true" />
              <span>Rotate to landscape for the widest view.</span>
            </span>
            <button
              type="button"
              aria-label="Dismiss rotate hint"
              onClick={() => setPortraitBannerDismissed(true)}
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full text-ink-600 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/75"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>

      {/* Bottom control surface: Candle tray on own row above Joystick/Interact below md */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-wrap items-end justify-between gap-x-3 gap-y-2.5 p-4 md:flex-nowrap md:p-6"
        style={{
          paddingBottom: "max(2.75rem, env(safe-area-inset-bottom))",
          paddingLeft: "max(1rem, env(safe-area-inset-left))",
          paddingRight: "max(1rem, env(safe-area-inset-right))",
        }}
      >
        {/* Left Virtual Joystick */}
        <div
          ref={padRef}
          role="application"
          aria-label="Movement joystick"
          data-virtual-joystick=""
          style={{ touchAction: "none" }}
          onPointerDown={(e) => {
            e.stopPropagation();
            if (paused || activePointerRef.current !== null) return;
            activePointerRef.current = e.pointerId;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Ignore if pointer is synthetic or already cancelled
            }
            updateStick(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (paused || activePointerRef.current !== e.pointerId) return;
            e.stopPropagation();
            updateStick(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (activePointerRef.current !== e.pointerId) return;
            e.stopPropagation();
            try {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            } catch {
              // Ignore if pointer capture is already released
            }
            resetStick();
          }}
          onPointerCancel={(e) => {
            if (activePointerRef.current !== e.pointerId) return;
            resetStick();
          }}
          className="pointer-events-auto order-2 relative flex h-28 w-28 shrink-0 touch-none select-none items-center justify-center rounded-full border border-rose-300/60 bg-white/55 shadow-md backdrop-blur-sm md:order-1"
        >
          <div
            aria-hidden="true"
            className="h-12 w-12 rounded-full border border-rose-400/70 bg-gradient-to-br from-rose-400 to-rose-500 shadow-sm transition-transform duration-75"
            style={{
              transform: `translate3d(${displayedKnob.x}px, ${displayedKnob.y}px, 0)`,
            }}
          />
        </div>

        {(canLightCandles && onLightCandle) || (isBlowoutMode && onExtinguishCandle) ? (
          <div
            role="group"
            aria-label={isBlowoutMode ? "Extinguish birthday candles" : "Birthday cake candles"}
            data-stage-f-candle-tray=""
            className="pointer-events-auto order-1 mx-auto flex w-full max-w-[94vw] items-center gap-1 overflow-x-auto rounded-2xl border border-rose-300/45 bg-white/88 px-2.5 py-1.5 shadow-sm backdrop-blur-sm md:order-2 md:grid md:w-auto md:max-w-none md:grid-cols-10 md:overflow-visible"
          >
            {Array.from({ length: STAGE_F_CANDLE_COUNT }, (_, idx) => {
              const isLit = litSet.has(idx);
              const isExtinguished = extinguishedSet.has(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() =>
                    isBlowoutMode
                      ? onExtinguishCandle?.(idx)
                      : onLightCandle?.(idx)
                  }
                  aria-label={
                    isBlowoutMode
                      ? `Extinguish candle ${idx + 1}`
                      : `Light candle ${idx + 1}`
                  }
                  aria-pressed={isBlowoutMode ? isExtinguished : isLit}
                  data-candle-index={idx}
                  data-candle-extinguished={isExtinguished ? "true" : "false"}
                  className={`inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-xl border px-2 font-sans text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/80 ${
                    isBlowoutMode
                      ? isExtinguished
                        ? "border-rose-200/70 bg-rose-50/70 text-ink-500 shadow-inner"
                        : "border-amber-300/80 bg-gradient-to-b from-amber-50 to-rose-50 text-amber-700 hover:brightness-95"
                      : isLit
                        ? "border-amber-300/80 bg-gradient-to-b from-amber-50 to-rose-50 text-amber-700 shadow-inner"
                        : "border-rose-200/80 bg-white text-ink-700 hover:bg-rose-50"
                  }`}
                >
                  <Flame
                    className={`h-3.5 w-3.5 ${
                      isBlowoutMode
                        ? isExtinguished
                          ? "text-ink-300"
                          : "fill-amber-400 text-amber-500"
                        : isLit
                          ? "fill-amber-400 text-amber-500"
                          : "text-rose-300"
                    }`}
                    aria-hidden="true"
                  />
                  <span>{idx + 1}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        {wishPhase === "completed" && stageHPhase === "locked" ? (
          <div className="pointer-events-auto order-1 flex w-full flex-wrap items-center justify-center gap-2 md:order-2 md:w-auto">
            <div
              role="status"
              data-stage-g-complete=""
              className="rounded-full border border-rose-300/60 bg-white/92 px-4 py-2 font-sans text-xs font-medium text-ink-800 shadow-sm backdrop-blur-sm"
            >
              Birthday Wish Complete
            </div>
            {onEnterExhibition ? (
              <button
                type="button"
                onClick={onEnterExhibition}
                data-stage-h-enter=""
                className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/50 bg-gradient-to-r from-rose-500 to-rose-400 px-4 py-2.5 font-sans text-xs font-semibold text-white shadow-md transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/80"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Enter Second Memory Exhibition</span>
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Right Interact Action */}
        {stageHPhase !== "dedication" ? (
          <button
            type="button"
            onClick={onInteract}
            aria-label={
              nearestMemoryOrder
                ? `Open memory ${nearestMemoryOrder}`
                : isBlowoutMode && !allCandlesExtinguished
                  ? "Extinguish next candle"
                  : canLightCandles && !allCandlesLit
                    ? "Light next candle"
                    : "Look around"
            }
            data-stage-c-interact=""
            className="pointer-events-auto order-3 inline-flex min-h-[48px] min-w-[48px] shrink-0 cursor-pointer items-center gap-2 rounded-full border border-rose-400/50 bg-gradient-to-r from-rose-500 to-rose-400 px-5 py-3 font-sans text-xs font-semibold text-white shadow-md transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/80 active:scale-95"
          >
            {(canLightCandles && !allCandlesLit) || (isBlowoutMode && !allCandlesExtinguished) ? (
              <Flame className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {nearestMemoryOrder
                ? `Open Memory ${nearestMemoryOrder}`
                : isBlowoutMode && !allCandlesExtinguished
                  ? "Extinguish Next Candle"
                  : canLightCandles && !allCandlesLit
                    ? "Light Next Candle"
                    : "Look Around"}
            </span>
          </button>
        ) : null}
      </div>
    </>
  );
}
