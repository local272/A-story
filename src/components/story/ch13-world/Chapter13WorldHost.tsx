"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import type { Chapter13WorldProps } from "@/lib/ch13-world/types";
import { probeWebGLSupport } from "@/lib/ch13-world/webgl-support";

function Chapter13LoadingView() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-dvh w-full items-center justify-center bg-[#fde8e4] px-6 text-center"
    >
      <div className="rounded-3xl border border-rose-300/40 bg-white/80 px-8 py-6 shadow-sm">
        <p className="font-display text-xl font-medium text-ink-900">
          A Little Heaven of Her Own
        </p>
        <p className="mt-1 font-sans text-sm text-ink-700">
          Preparing the dream world…
        </p>
      </div>
    </div>
  );
}

const Chapter13WorldCanvas = dynamic(
  () =>
    import("@/components/story/ch13-world/Chapter13WorldCanvas").then(
      (mod) => mod.Chapter13WorldCanvas,
    ),
  {
    ssr: false,
    loading: () => <Chapter13LoadingView />,
  },
);

const emptySubscribe = () => () => {};
const getClientWebGLSupport = () => probeWebGLSupport();
const getServerWebGLSupport = () => "checking" as const;

/**
 * Dynamic integration boundary for Chapter 13 ("A Little Heaven of Her Own").
 * Checks WebGL availability before mounting the 3D canvas and notifies the caller
 * at most once if WebGL is unavailable, renderer init fails, or context is lost.
 */
export function Chapter13WorldHost({
  onWebGLUnavailable,
  ...props
}: Chapter13WorldProps) {
  const webglSupport = useSyncExternalStore(
    emptySubscribe,
    getClientWebGLSupport,
    getServerWebGLSupport,
  );
  const [rendererFailed, setRendererFailed] = useState(false);
  const fallbackNotifiedRef = useRef(false);

  const notifyUnavailableOnce = useCallback(() => {
    if (fallbackNotifiedRef.current) return;
    fallbackNotifiedRef.current = true;
    onWebGLUnavailable?.();
  }, [onWebGLUnavailable]);

  const isUnavailable = webglSupport === "unavailable" || rendererFailed;

  useEffect(() => {
    if (webglSupport === "unavailable") {
      notifyUnavailableOnce();
    }
  }, [notifyUnavailableOnce, webglSupport]);

  const handleRendererFailed = useCallback(() => {
    setRendererFailed(true);
    notifyUnavailableOnce();
  }, [notifyUnavailableOnce]);

  if (webglSupport === "checking") {
    return <Chapter13LoadingView />;
  }

  if (isUnavailable) {
    return (
      <div
        role="status"
        aria-live="polite"
        data-ch13-webgl-unavailable=""
        className="flex h-dvh w-full items-center justify-center bg-[#fde8e4] px-6 text-center"
      >
        <div className="rounded-3xl border border-rose-300/40 bg-white/85 px-8 py-6 shadow-sm">
          <p className="font-display text-xl font-medium text-ink-900">
            A Little Heaven of Her Own
          </p>
          <p className="mt-1 font-sans text-sm text-ink-700">
            Switching to the classic birthday experience…
          </p>
        </div>
      </div>
    );
  }

  return (
    <Chapter13WorldCanvas
      {...props}
      onWebGLUnavailable={handleRendererFailed}
    />
  );
}
