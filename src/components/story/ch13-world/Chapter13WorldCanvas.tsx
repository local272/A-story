"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import * as THREE from "three";

import {
  StageCMobileControls,
  type JoystickVector,
} from "@/components/story/ch13-world/StageCMobileControls";
import { StageDMemoryModal } from "@/components/story/ch13-world/StageDMemoryModal";
import { StageHDedicationCard } from "@/components/story/ch13-world/StageHDedicationCard";
import {
  Ch13CompletionController,
  type Ch13CompletionState,
} from "@/lib/ch13-world/completion-lifecycle";
import {
  createCh13AssetLoaders,
  disposeObject3DSubtree,
} from "@/lib/ch13-world/asset-pipeline";
import {
  CH13_PROACTIVE_REFRESH_MS,
  CH13_RESUME_REFRESH_BUFFER_MS,
  Ch13PhotoRefreshCoordinator,
  shouldRefreshSignedPhotosOnResume,
} from "@/lib/ch13-world/photo-refresh";
import { detectInitialQualityTier } from "@/lib/ch13-world/quality-tier";
import { buildStageBEnvironment } from "@/lib/ch13-world/stage-b-environment";
import {
  buildStageCCharacter,
  type CharacterAnimState,
} from "@/lib/ch13-world/stage-c-character";
import { buildStageDJourney } from "@/lib/ch13-world/stage-d-journey";
import {
  mergeChapter13Photos,
  type StageDMemoryEntry,
} from "@/lib/ch13-world/stage-d-memories";
import {
  StageEArrivalController,
  type StageEArrivalPhase,
} from "@/lib/ch13-world/stage-e-arrival";
import { buildStageEDestination } from "@/lib/ch13-world/stage-e-destination";
import { StageFCandleController } from "@/lib/ch13-world/stage-f-candles";
import {
  StageGWishController,
  type StageGWishPhase,
} from "@/lib/ch13-world/stage-g-wish";
import {
  StageHExhibitionController,
  type StageHPhase,
} from "@/lib/ch13-world/stage-h-exhibition";
import { buildStageHScene } from "@/lib/ch13-world/stage-h-scene";
import type {
  Chapter13RenderStats,
  Chapter13WorldProps,
  QualityTierId,
} from "@/lib/ch13-world/types";

const DEFAULT_YAW = 0.06;
const DEFAULT_PITCH = 0.3;
const DEFAULT_DISTANCE = 5.8;

/**
 * Stage C playable 3D prototype canvas:
 * Stage B dream-world + temporary stylised female character + damped third-person
 * orbit camera + desktop WASD/Arrow/Mouse + mobile dual-thumb joystick & swipe.
 */
export function Chapter13WorldCanvas({
  photos,
  dedication,
  photosExpiresAt = null,
  previewDraft = false,
  localDraftPreview = false,
  onCompleted,
  onReturn,
  onWebGLUnavailable,
  isChapterCompleted = false,
  ownerPreview = false,
}: Chapter13WorldProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = Boolean(useReducedMotion());

  const [contextLost, setContextLost] = useState(false);
  const [paused, setPaused] = useState(false);
  const [isPortrait, setIsPortrait] = useState(false);
  const [animState, setAnimState] = useState<CharacterAnimState>("idle");
  const [nearestMemoryOrder, setNearestMemoryOrder] = useState<number | null>(null);
  const [revealedCount, setRevealedCount] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [completedOrders, setCompletedOrders] = useState<number[]>([]);
  const [arrivalPhase, setArrivalPhase] = useState<StageEArrivalPhase>("locked");
  const [nearLockedArchway, setNearLockedArchway] = useState(false);
  const [insideDestination, setInsideDestination] = useState(false);
  const [litCandlesCount, setLitCandlesCount] = useState(0);
  const [litCandleIndices, setLitCandleIndices] = useState<number[]>([]);
  const [wishPhase, setWishPhase] = useState<StageGWishPhase>("locked");
  const [extinguishedCount, setExtinguishedCount] = useState(0);
  const [extinguishedIndices, setExtinguishedIndices] = useState<number[]>([]);
  const [stageHPhase, setStageHPhase] = useState<StageHPhase>("locked");
  const [blackoutOpacity, setBlackoutOpacity] = useState(0);
  const [exhibitionVisitedCount, setExhibitionVisitedCount] = useState(0);
  const [activeModal, setActiveModal] = useState<{
    entry: StageDMemoryEntry;
    previewSrc: string | null;
  } | null>(null);
  const [stats, setStats] = useState<Chapter13RenderStats | null>(null);
  const [tierId, setTierId] = useState<QualityTierId>("mid-mobile");
  const [completionState, setCompletionState] = useState<Ch13CompletionState>(() => ({
    phase: "dedication",
    errorMessage: null,
    completionRecorded: Boolean(isChapterCompleted),
    canReturn: false,
  }));

  const onCompletedRef = useRef(onCompleted);
  const onReturnRef = useRef(onReturn);
  const initialPhotosRef = useRef(photos);
  useEffect(() => {
    onCompletedRef.current = onCompleted;
  }, [onCompleted]);
  useEffect(() => {
    onReturnRef.current = onReturn;
  }, [onReturn]);
  useEffect(() => {
    initialPhotosRef.current = photos;
  }, [photos]);

  const completionControllerRef = useRef<Ch13CompletionController | null>(null);
  const getCompletionController = useCallback(() => {
    if (!completionControllerRef.current) {
      completionControllerRef.current = new Ch13CompletionController({
        isChapterCompleted,
        ownerPreview,
        onCompleted: (slug) => onCompletedRef.current?.(slug),
        onReturn: () => onReturnRef.current?.(),
      });
    }
    return completionControllerRef.current;
  }, [isChapterCompleted, ownerPreview]);

  const pausedRef = useRef(false);
  const modalOpenRef = useRef(false);
  const onWebGLUnavailableRef = useRef(onWebGLUnavailable);
  const fallbackTriggeredRef = useRef(false);
  useEffect(() => {
    onWebGLUnavailableRef.current = onWebGLUnavailable;
  }, [onWebGLUnavailable]);

  const triggerFallbackOnce = useCallback(() => {
    if (fallbackTriggeredRef.current) return;
    fallbackTriggeredRef.current = true;
    onWebGLUnavailableRef.current?.();
  }, []);
  const clearInputsRef = useRef<(() => void) | null>(null);
  const joystickRef = useRef<JoystickVector>({ x: 0, y: 0 });
  const triggerInteractRef = useRef<(() => void) | null>(null);
  const arrivalControllerRef = useRef<StageEArrivalController | null>(null);
  const candleControllerRef = useRef<StageFCandleController | null>(null);
  const wishControllerRef = useRef<StageGWishController | null>(null);
  const exhibitionControllerRef = useRef<StageHExhibitionController | null>(null);
  const stageDRef = useRef<ReturnType<typeof buildStageDJourney> | null>(null);
  const stageHRef = useRef<ReturnType<typeof buildStageHScene> | null>(null);
  const orbitTargetRef = useRef({
    yaw: DEFAULT_YAW,
    pitch: DEFAULT_PITCH,
    distance: DEFAULT_DISTANCE,
  });

  useEffect(() => {
    pausedRef.current = paused || activeModal !== null;
    modalOpenRef.current = activeModal !== null;
    if (paused || activeModal !== null) {
      clearInputsRef.current?.();
    }
  }, [paused, activeModal]);

  const handleResetCamera = useCallback(() => {
    orbitTargetRef.current = {
      yaw: DEFAULT_YAW,
      pitch: DEFAULT_PITCH,
      distance: DEFAULT_DISTANCE,
    };
  }, []);

  const handleInteract = useCallback(() => {
    triggerInteractRef.current?.();
  }, []);

  const handleJoystickChange = useCallback((vec: JoystickVector) => {
    joystickRef.current = vec;
  }, []);

  const handleSkipArrival = useCallback(() => {
    const ctrl = arrivalControllerRef.current;
    if (!ctrl) return;
    ctrl.skipArrival();
    setArrivalPhase(ctrl.getState(prefersReduced).phase);
  }, [prefersReduced]);

  const handleLightCandle = useCallback((index: number) => {
    const ctrl = candleControllerRef.current;
    const wishCtrl = wishControllerRef.current;
    if (!ctrl || (wishCtrl && wishCtrl.getState().phase !== "locked")) return;
    if (ctrl.lightCandle(index)) {
      const next = ctrl.getState();
      setLitCandlesCount(next.litCount);
      setLitCandleIndices(next.litIndices);
    }
  }, []);

  const handleExtinguishCandle = useCallback((index: number) => {
    const ctrl = candleControllerRef.current;
    const wishCtrl = wishControllerRef.current;
    if (!ctrl || !wishCtrl) return;
    if (wishCtrl.extinguishCandle(index, ctrl.isLit(index))) {
      const next = wishCtrl.getState();
      setExtinguishedCount(next.extinguishedCount);
      setExtinguishedIndices(next.extinguishedIndices);
      setWishPhase(next.phase);
    }
  }, []);

  const handleEnterExhibition = useCallback(() => {
    const exh = exhibitionControllerRef.current;
    if (!exh) return;
    if (exh.enterExhibition()) {
      setStageHPhase(exh.getState().phase);
    }
  }, []);

  const handleEnterDedication = useCallback(() => {
    const exh = exhibitionControllerRef.current;
    if (!exh) return;
    if (exh.enterDedication()) {
      setStageHPhase(exh.getState().phase);
    }
  }, []);

  const handleConfirmCompletion = useCallback(() => {
    const ctrl = getCompletionController();
    const exhPhase = exhibitionControllerRef.current?.getState().phase ?? stageHPhase;
    setCompletionState(ctrl.confirmCompletion(exhPhase));
  }, [getCompletionController, stageHPhase]);

  const handleReturnFromDedication = useCallback(() => {
    const ctrl = getCompletionController();
    setCompletionState(ctrl.returnToGarden());
  }, [getCompletionController]);

  const handleCloseModal = useCallback(() => {
    setActiveModal((prev) => {
      if (prev && exhibitionControllerRef.current?.getState().phase === "exploring") {
        exhibitionControllerRef.current.markMemoryClosed();
        setExhibitionVisitedCount(
          exhibitionControllerRef.current.getState().visitedCount,
        );
      } else if (prev && arrivalControllerRef.current) {
        arrivalControllerRef.current.markMemoryClosed(prev.entry.order);
        const nextState = arrivalControllerRef.current.getState(prefersReduced);
        setCompletedCount(nextState.completedCount);
        setCompletedOrders(
          Array.from(arrivalControllerRef.current.getCompletedOrders()).sort(
            (a, b) => a - b,
          ),
        );
        setArrivalPhase(nextState.phase);
      }
      return null;
    });
  }, [prefersReduced]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const tier = detectInitialQualityTier();
    setTierId(tier.id);

    let renderer: THREE.WebGLRenderer;
    try {
      const probeCanvas = document.createElement("canvas");
      const gl =
        probeCanvas.getContext("webgl2") ||
        probeCanvas.getContext("webgl") ||
        probeCanvas.getContext("experimental-webgl");
      if (!gl) {
        triggerFallbackOnce();
        return;
      }
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
        alpha: false,
      });
    } catch {
      triggerFallbackOnce();
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tier.maxDpr));
    renderer.setSize(container.clientWidth || 1, container.clientHeight || 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    if (tier.shadowsEnabled) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    renderer.domElement.style.touchAction = "none";
    container.appendChild(renderer.domElement);
    renderer.domElement.tabIndex = 0;
    renderer.domElement.setAttribute(
      "aria-label",
      "Chapter 13 Stage C 3D Character Prototype",
    );

    let loaders: ReturnType<typeof createCh13AssetLoaders> | null = null;
    let scene: THREE.Scene | null = null;
    let stageB: ReturnType<typeof buildStageBEnvironment> | null = null;
    let stageD: ReturnType<typeof buildStageDJourney> | null = null;
    let stageE: ReturnType<typeof buildStageEDestination> | null = null;
    let stageH: ReturnType<typeof buildStageHScene> | null = null;
    let character: ReturnType<typeof buildStageCCharacter> | null = null;

    let refreshCoordinator: Ch13PhotoRefreshCoordinator | null = null;
    let proactiveRefreshTimer: number | null = null;
    let currentExpiresAtMs: number | null = null;

    const scheduleProactiveRefresh = (expiresAtIso?: string | null) => {
      if (proactiveRefreshTimer !== null) {
        window.clearTimeout(proactiveRefreshTimer);
        proactiveRefreshTimer = null;
      }
      const parsedExpiry = expiresAtIso ? Date.parse(expiresAtIso) : NaN;
      if (Number.isFinite(parsedExpiry)) {
        currentExpiresAtMs = parsedExpiry;
        const delayMs = Math.max(
          60_000,
          parsedExpiry - Date.now() - CH13_RESUME_REFRESH_BUFFER_MS,
        );
        proactiveRefreshTimer = window.setTimeout(() => {
          void refreshCoordinator?.refreshAll();
        }, delayMs);
      } else if (initialPhotosRef.current?.some((p) => p.enabled !== false && p.signedUrl)) {
        currentExpiresAtMs = Date.now() + CH13_PROACTIVE_REFRESH_MS + CH13_RESUME_REFRESH_BUFFER_MS;
        proactiveRefreshTimer = window.setTimeout(() => {
          void refreshCoordinator?.refreshAll();
        }, CH13_PROACTIVE_REFRESH_MS);
      }
    };

    try {
      loaders = createCh13AssetLoaders(renderer);
      scene = new THREE.Scene();
      const initialMemories = mergeChapter13Photos(initialPhotosRef.current);
      stageB = buildStageBEnvironment(scene, tier, prefersReduced);

      refreshCoordinator = localDraftPreview
        ? null
        : new Ch13PhotoRefreshCoordinator(
            async () => {
              const query = ownerPreview && previewDraft ? "?scope=draft" : "";
              const response = await fetch(`/api/story/ch13-photos${query}`, {
                cache: "no-store",
              });
              if (!response.ok) return null;
              const json = (await response.json().catch(() => null)) as {
                ok?: boolean;
                photos?: Chapter13WorldProps["photos"];
                expiresAt?: string | null;
              } | null;
              if (!json?.ok || !Array.isArray(json.photos)) return null;
              return { photos: json.photos, expiresAt: json.expiresAt ?? null };
            },
            (res) => {
              const changedOrders = stageD?.updatePhotoUrls(res.photos) ?? [];
              if (changedOrders.length > 0) {
                stageH?.invalidatePhotoBindings(changedOrders);
              }
              scheduleProactiveRefresh(res.expiresAt);
            },
          );

      stageD = buildStageDJourney(scene, initialMemories, tier, {
        onPhotoLoadFailed: (order) =>
          refreshCoordinator
            ? refreshCoordinator.refreshForFailedOrder(order)
            : Promise.resolve(null),
        onPhotoTextureUpdated: (order) => {
          stageH?.invalidatePhotoBindings([order]);
        },
      });
      stageDRef.current = stageD;
      stageE = buildStageEDestination(scene, tier);
      stageH = buildStageHScene(scene, initialMemories);
      stageHRef.current = stageH;
      character = buildStageCCharacter(tier.shadowsEnabled);
      scene.add(character.group);

      if (!localDraftPreview) {
        if (initialPhotosRef.current?.some((p) => p.enabled !== false && p.signedUrl)) {
          scheduleProactiveRefresh(photosExpiresAt);
        }
        // Fetch fresh signed URLs on mount so uploaded keepsakes are visible
        // even when the persisted draft/published content has no signed URL.
        void refreshCoordinator?.refreshAll();
      }
    } catch {
      stageDRef.current = null;
      stageHRef.current = null;
      if (proactiveRefreshTimer !== null) {
        window.clearTimeout(proactiveRefreshTimer);
      }
      refreshCoordinator?.dispose();
      character?.dispose();
      stageH?.dispose();
      stageE?.dispose();
      stageD?.dispose();
      stageB?.dispose();
      if (scene) disposeObject3DSubtree(scene);
      loaders?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      triggerFallbackOnce();
      return;
    }

    const arrival = new StageEArrivalController();
    arrivalControllerRef.current = arrival;
    const candles = new StageFCandleController();
    candleControllerRef.current = candles;
    const wish = new StageGWishController();
    wishControllerRef.current = wish;
    const exhibition = new StageHExhibitionController();
    exhibitionControllerRef.current = exhibition;

    const openMemoryByOrder = (order: number) => {
      if (exhibition.getState().phase === "exploring") {
        const entry = stageH.getMemoryEntry(order);
        if (!entry) return;
        exhibition.markMemoryOpened(order);
        setExhibitionVisitedCount(exhibition.getState().visitedCount);
        setActiveModal({
          entry,
          previewSrc: stageH.getModalPreviewUrl(order),
        });
        return;
      }
      const entry = stageD.getMemoryEntry(order);
      if (!entry) return;
      arrival.markMemoryOpened();
      setActiveModal({
        entry,
        previewSrc: stageD.getModalPreviewUrl(order),
      });
    };

    triggerInteractRef.current = () => {
      if (pausedRef.current) return;
      if (exhibition.getState().phase === "exploring") {
        const nearestExh = stageH.getNearestExhibitionOrder();
        if (nearestExh !== null) {
          openMemoryByOrder(nearestExh);
          return;
        }
        character.triggerLookAround();
        return;
      }
      const nearest = stageD.getNearestMemoryOrder();
      if (nearest !== null) {
        openMemoryByOrder(nearest);
        return;
      }
      const arrState = arrival.getState(prefersReduced);
      if (
        arrState.phase === "revealed" &&
        stageE.isInsideDestination(character.position)
      ) {
        const wState = wish.getState();
        if (wState.phase === "locked" && !candles.getState().allLit) {
          const litIdx = candles.lightNextUnlit();
          if (litIdx !== null) {
            const next = candles.getState();
            setLitCandlesCount(next.litCount);
            setLitCandleIndices(next.litIndices);
          }
          return;
        }
        if (
          (wState.phase === "wish-pause" || wState.phase === "blowing-out") &&
          !wState.allExtinguished
        ) {
          const extIdx = wish.extinguishNextLit((idx) => candles.isLit(idx));
          if (extIdx !== null) {
            const next = wish.getState();
            setExtinguishedCount(next.extinguishedCount);
            setExtinguishedIndices(next.extinguishedIndices);
            setWishPhase(next.phase);
          }
          return;
        }
      }
      character.triggerLookAround();
    };

    const camera = new THREE.PerspectiveCamera(
      48,
      (container.clientWidth || 1) / (container.clientHeight || 1),
      0.1,
      220,
    );

    const currentOrbit = { ...orbitTargetRef.current };
    const currentLookTarget = new THREE.Vector3(
      character.position.x,
      character.position.y + 1.25,
      character.position.z,
    );
    const pressedKeys = new Set<string>();
    let dragPointerId: number | null = null;
    let pointerDownX = 0;
    let pointerDownY = 0;
    let lastPointerX = 0;
    let lastPointerY = 0;
    const raycaster = new THREE.Raycaster();
    const ndcPointer = new THREE.Vector2();

    const onPointerDown = (event: PointerEvent) => {
      if (pausedRef.current || dragPointerId !== null) return;
      dragPointerId = event.pointerId;
      pointerDownX = event.clientX;
      pointerDownY = event.clientY;
      lastPointerX = event.clientX;
      lastPointerY = event.clientY;
      try {
        renderer.domElement.setPointerCapture(event.pointerId);
      } catch {
        // Ignore if pointer is already released or synthetic
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      if (pausedRef.current || dragPointerId !== event.pointerId) return;
      const dx = event.clientX - lastPointerX;
      const dy = event.clientY - lastPointerY;
      lastPointerX = event.clientX;
      lastPointerY = event.clientY;

      orbitTargetRef.current.yaw -= dx * 0.0065;
      orbitTargetRef.current.pitch = THREE.MathUtils.clamp(
        orbitTargetRef.current.pitch + dy * 0.005,
        0.12,
        0.78,
      );
    };

    const onPointerUp = (event: PointerEvent) => {
      if (dragPointerId !== event.pointerId) return;
      dragPointerId = null;
      try {
        if (renderer.domElement.hasPointerCapture(event.pointerId)) {
          renderer.domElement.releasePointerCapture(event.pointerId);
        }
      } catch {
        // Ignore if pointer capture is already released
      }

      // Tap without drag: check if user tapped a revealed 3D memory frame
      if (
        !pausedRef.current &&
        event.type === "pointerup" &&
        Math.hypot(event.clientX - pointerDownX, event.clientY - pointerDownY) < 10
      ) {
        const rect = renderer.domElement.getBoundingClientRect();
        ndcPointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        ndcPointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(ndcPointer, camera);
        if (exhibition.getState().phase === "exploring") {
          const pickedExh = stageH.pickMemoryFromRaycaster(raycaster);
          if (pickedExh !== null) {
            openMemoryByOrder(pickedExh);
          }
          return;
        }
        const pickedOrder = stageD.pickMemoryFromRaycaster(raycaster);
        if (pickedOrder !== null) {
          openMemoryByOrder(pickedOrder);
          return;
        }
        if (
          arrival.getState(prefersReduced).phase === "revealed" &&
          stageE.isInsideDestination(character.position)
        ) {
          const pickedCandle = stageE.pickCandleFromRaycaster(raycaster);
          if (pickedCandle !== null) {
            if (wish.getState().phase === "locked") {
              if (candles.lightCandle(pickedCandle)) {
                const next = candles.getState();
                setLitCandlesCount(next.litCount);
                setLitCandleIndices(next.litIndices);
              }
            } else if (
              wish.extinguishCandle(pickedCandle, candles.isLit(pickedCandle))
            ) {
              const next = wish.getState();
              setExtinguishedCount(next.extinguishedCount);
              setExtinguishedIndices(next.extinguishedIndices);
              setWishPhase(next.phase);
            }
          }
        }
      }
    };

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      if (pausedRef.current) return;
      orbitTargetRef.current.distance = THREE.MathUtils.clamp(
        orbitTargetRef.current.distance + event.deltaY * 0.006,
        4.2,
        11.5,
      );
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (key === "escape") {
        // Escape must never accidentally exit the chapter.
        event.preventDefault();
        return;
      }
      if (pausedRef.current) return;
      if (key === "enter" || key === " ") {
        const target = event.target as HTMLElement | null;
        const tag = target?.tagName;
        const isInteractive =
          tag === "BUTTON" ||
          tag === "A" ||
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          Boolean(target?.isContentEditable) ||
          target?.getAttribute("role") === "button" ||
          target?.getAttribute("role") === "link";
        if (!isInteractive) {
          event.preventDefault();
          triggerInteractRef.current?.();
        }
        return;
      }
      pressedKeys.add(key);
    };

    clearInputsRef.current = () => {
      pressedKeys.clear();
      dragPointerId = null;
      joystickRef.current = { x: 0, y: 0 };
    };

    const onKeyUp = (event: KeyboardEvent) => {
      pressedKeys.delete(event.key.toLowerCase());
    };

    const handleResumeCheck = () => {
      if (shouldRefreshSignedPhotosOnResume(currentExpiresAtMs)) {
        void refreshCoordinator?.refreshAll();
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        clearInputsRef.current?.();
      } else if (document.visibilityState === "visible") {
        handleResumeCheck();
      }
    };

    const onWindowBlur = () => {
      clearInputsRef.current?.();
    };

    const onWindowFocus = () => {
      handleResumeCheck();
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("pointercancel", onPointerUp);
    renderer.domElement.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("blur", onWindowBlur);
    window.addEventListener("focus", onWindowFocus);

    const handleResize = () => {
      const w = container.clientWidth || 1;
      const h = container.clientHeight || 1;
      setIsPortrait(w < h);
      camera.aspect = w / h;
      camera.fov = w < h ? 58 : 48;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tier.maxDpr));
      renderer.setSize(w, h);
    };
    handleResize();

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    let rafId = 0;
    let disposed = false;

    const cleanup = () => {
      if (disposed) return;
      disposed = true;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      resizeObserver.disconnect();
      clearInputsRef.current = null;
      triggerInteractRef.current = null;
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointercancel", onPointerUp);
      renderer.domElement.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("blur", onWindowBlur);
      window.removeEventListener("focus", onWindowFocus);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      renderer.domElement.removeEventListener(
        "webglcontextrestored",
        onContextRestored,
      );
      if (proactiveRefreshTimer !== null) {
        window.clearTimeout(proactiveRefreshTimer);
        proactiveRefreshTimer = null;
      }
      refreshCoordinator?.dispose();
      arrivalControllerRef.current = null;
      candleControllerRef.current = null;
      wishControllerRef.current = null;
      exhibitionControllerRef.current = null;
      stageDRef.current = null;
      stageHRef.current = null;
      character.dispose();
      stageH.dispose();
      stageE.dispose();
      stageD.dispose();
      stageB.dispose();
      disposeObject3DSubtree(scene);
      loaders.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };

    const onContextLost = (event: Event) => {
      event.preventDefault();
      if (disposed || fallbackTriggeredRef.current) return;
      setContextLost(true);
      cleanup();
      triggerFallbackOnce();
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);
    renderer.domElement.addEventListener(
      "webglcontextrestored",
      onContextRestored,
    );

    let frames = 0;
    let lastSample = performance.now();
    let prevTime = lastSample;
    let elapsedSec = 0;
    let lastAnimSnapshot: CharacterAnimState = "idle";
    let lastNearestSnapshot: number | null = null;
    let lastRevealedSnapshot = 0;
    let lastArrivalPhaseSnapshot: StageEArrivalPhase = "locked";
    let lastNearLockedArchwaySnapshot = false;
    let lastWishPhaseSnapshot: StageGWishPhase = "locked";
    let lastStageHPhaseSnapshot: StageHPhase = "locked";
    let lastBlackoutSnapshot = -1;
    let lastInsideDestSnapshot = false;
    const blendedLookTarget = new THREE.Vector3();

    const clampWorldBounds = (pos: THREE.Vector3) => {
      const unlocked = arrival.getState(prefersReduced).arrivalTriggered;
      if (stageE.clampDestinationPosition(pos, unlocked)) {
        return;
      }
      stageD.clampPosition(pos);
    };

    const tick = (now: number) => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(tick);
      const rawDt = Math.min(0.05, (now - prevTime) / 1000);
      prevTime = now;
      const dt = pausedRef.current ? 0 : rawDt;
      elapsedSec += dt;

      arrival.update(dt, pausedRef.current, prefersReduced);
      candles.update(dt, pausedRef.current, prefersReduced);
      const candleState = candles.getState();
      wish.syncFromCandles(candleState.allLit);
      wish.update(dt, pausedRef.current, prefersReduced);
      const wishState = wish.getState();
      exhibition.syncGate(wishState.readyForNextStage);
      exhibition.update(dt, pausedRef.current, prefersReduced);
      const arrivalState = arrival.getState(prefersReduced);
      const exhibitionState = exhibition.getState();
      if (arrivalState.phase !== lastArrivalPhaseSnapshot) {
        lastArrivalPhaseSnapshot = arrivalState.phase;
        setArrivalPhase(arrivalState.phase);
      }
      if (wishState.phase !== lastWishPhaseSnapshot) {
        lastWishPhaseSnapshot = wishState.phase;
        setWishPhase(wishState.phase);
      }
      if (exhibitionState.phase !== lastStageHPhaseSnapshot) {
        lastStageHPhaseSnapshot = exhibitionState.phase;
        setStageHPhase(exhibitionState.phase);
      }
      if (Math.abs(exhibitionState.blackoutOpacity - lastBlackoutSnapshot) > 0.01) {
        lastBlackoutSnapshot = exhibitionState.blackoutOpacity;
        setBlackoutOpacity(exhibitionState.blackoutOpacity);
      }
      character.setWishPose(wishState.phase === "wish-pause");
      character.setCelebratePose(
        wishState.phase === "completed" && exhibitionState.phase === "locked",
      );

      // Combine keyboard + virtual joystick in camera-relative XZ space
      let inputX = joystickRef.current.x;
      let inputZ = joystickRef.current.y;
      if (pressedKeys.has("w") || pressedKeys.has("arrowup")) inputZ -= 1;
      if (pressedKeys.has("s") || pressedKeys.has("arrowdown")) inputZ += 1;
      if (pressedKeys.has("a") || pressedKeys.has("arrowleft")) inputX -= 1;
      if (pressedKeys.has("d") || pressedKeys.has("arrowright")) inputX += 1;

      const sinYaw = Math.sin(currentOrbit.yaw);
      const cosYaw = Math.cos(currentOrbit.yaw);
      // Forward along -cameraLookVector, Right perpendicular
      let moveWorldX = inputX * cosYaw + inputZ * sinYaw;
      let moveWorldZ = -inputX * sinYaw + inputZ * cosYaw;

      // In Final Dedication, gently position character in front of cake & exhibition
      if (exhibitionState.phase === "dedication") {
        const toCenterX = 0 - character.position.x;
        const toCenterZ = -60.8 - character.position.z;
        const distToCenter = Math.hypot(toCenterX, toCenterZ);
        if (distToCenter > 0.15) {
          moveWorldX = toCenterX / distToCenter;
          moveWorldZ = toCenterZ / distToCenter;
        } else {
          moveWorldX = 0;
          moveWorldZ = 0;
        }
      }

      character.update(
        dt,
        elapsedSec,
        moveWorldX,
        moveWorldZ,
        prefersReduced,
        clampWorldBounds,
      );
      stageD.setExhibitionMode(
        exhibitionState.phase === "exploring" ||
          exhibitionState.phase === "dedication",
      );
      stageD.update(
        elapsedSec,
        dt,
        character.position,
        prefersReduced,
        arrival.getCompletedOrders(),
      );
      stageE.update(
        elapsedSec,
        arrivalState.curtainOpen,
        arrivalState.arrivalTriggered,
        prefersReduced,
        character.position.z,
        candleState,
        wishState,
        exhibitionState.transitionProgress,
      );
      stageH.update(
        elapsedSec,
        character.position,
        prefersReduced,
        exhibitionState,
        stageD.getSharedTexture,
        stageD.getModalPreviewUrl,
      );

      const snap = stageD.getSnapshot();
      const activeNearest =
        exhibitionState.phase === "exploring"
          ? stageH.getNearestExhibitionOrder()
          : snap.nearestOrder;
      if (activeNearest !== lastNearestSnapshot) {
        lastNearestSnapshot = activeNearest;
        setNearestMemoryOrder(activeNearest);
      }
      character.setInspectPose(activeNearest !== null);
      if (snap.revealedCount !== lastRevealedSnapshot) {
        lastRevealedSnapshot = snap.revealedCount;
        setRevealedCount(snap.revealedCount);
      }

      const nextAnim = character.getAnimState();
      if (nextAnim !== lastAnimSnapshot) {
        lastAnimSnapshot = nextAnim;
        setAnimState(nextAnim);
      }

      // Smoothly damped third-person follow camera
      const damp = 1 - Math.exp(-9 * Math.max(0.016, rawDt));
      currentOrbit.yaw += (orbitTargetRef.current.yaw - currentOrbit.yaw) * damp;
      currentOrbit.pitch +=
        (orbitTargetRef.current.pitch - currentOrbit.pitch) * damp;
      currentOrbit.distance +=
        (orbitTargetRef.current.distance - currentOrbit.distance) * damp;

      const targetX = character.position.x;
      const targetY = character.position.y + 1.25;
      const targetZ = character.position.z;
      currentLookTarget.x += (targetX - currentLookTarget.x) * damp;
      currentLookTarget.y += (targetY - currentLookTarget.y) * damp;
      currentLookTarget.z += (targetZ - currentLookTarget.z) * damp;

      const insideDest =
        arrivalState.arrivalTriggered &&
        stageE.isInsideDestination(character.position);
      if (insideDest !== lastInsideDestSnapshot) {
        lastInsideDestSnapshot = insideDest;
        setInsideDestination(insideDest);
      }
      const nearLocked =
        !arrivalState.arrivalTriggered && character.position.z <= -51.5;
      if (nearLocked !== lastNearLockedArchwaySnapshot) {
        lastNearLockedArchwaySnapshot = nearLocked;
        setNearLockedArchway(nearLocked);
      }
      const arrivalDistBoost =
        exhibitionState.phase === "transitioning" ||
        exhibitionState.phase === "exploring" ||
        exhibitionState.phase === "dedication"
          ? 2.4 + exhibitionState.dedicationBlend * 1.1
          : insideDest
            ? 1.2 - wishState.wishBlend * 0.45
            : 3.2;
      const cosPitch = Math.cos(currentOrbit.pitch);
      const camDist =
        currentOrbit.distance + arrivalState.cameraBlend * arrivalDistBoost;
      camera.position.set(
        currentLookTarget.x + Math.sin(currentOrbit.yaw) * cosPitch * camDist,
        currentLookTarget.y +
          Math.sin(currentOrbit.pitch) * camDist +
          arrivalState.cameraBlend * (insideDest ? 0.45 : 0.9),
        currentLookTarget.z + Math.cos(currentOrbit.yaw) * cosPitch * camDist,
      );
      blendedLookTarget
        .copy(currentLookTarget)
        .lerp(
          stageE.cakeCenter,
          arrivalState.cameraBlend * (insideDest ? 0.48 : 0.55),
        );
      if (insideDest && arrivalState.cameraBlend > 0.1) {
        blendedLookTarget.y += 1.35 * arrivalState.cameraBlend;
      }
      camera.lookAt(blendedLookTarget);

      try {
        stageB.update(elapsedSec, dt, camera, exhibitionState.nightBlend);
        renderer.render(scene, camera);
      } catch {
        cleanup();
        triggerFallbackOnce();
        return;
      }

      container.dataset.cameraYaw = currentOrbit.yaw.toFixed(3);
      container.dataset.cameraPitch = currentOrbit.pitch.toFixed(3);
      container.dataset.cameraDist = currentOrbit.distance.toFixed(2);
      container.dataset.charX = character.position.x.toFixed(3);
      container.dataset.charZ = character.position.z.toFixed(3);
      container.dataset.journeyRevealed = String(snap.revealedCount);
      container.dataset.nearestMemory = activeNearest ? String(activeNearest) : "";
      container.dataset.arrivalPhase = arrivalState.phase;
      container.dataset.completedMemories = String(arrivalState.completedCount);
      container.dataset.curtainOpen = arrivalState.curtainOpen.toFixed(2);
      container.dataset.litCandles = String(candleState.litCount);
      container.dataset.insideDestination = insideDest ? "true" : "false";
      container.dataset.wishPhase = wishState.phase;
      container.dataset.extinguishedCandles = String(wishState.extinguishedCount);
      container.dataset.readyNextStage = wishState.readyForNextStage ? "true" : "false";
      const charStats = character.getStats();
      container.dataset.charTris = String(charStats.triangles);
      container.dataset.charCalls = String(charStats.drawCalls);
      container.dataset.stageHPhase = exhibitionState.phase;
      container.dataset.blackoutOpacity = exhibitionState.blackoutOpacity.toFixed(2);
      container.dataset.blackoutHoldSec = exhibitionState.blackoutHoldElapsedSec.toFixed(2);
      container.dataset.exhibitionVisited = String(exhibitionState.visitedCount);

      frames += 1;
      if (now - lastSample >= 1000) {
        setStats({
          fps: Math.round((frames * 1000) / (now - lastSample)),
          drawCalls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          textures: renderer.info.memory.textures,
          geometries: renderer.info.memory.geometries,
        });
        frames = 0;
        lastSample = now;
      }
    };
    rafId = window.requestAnimationFrame(tick);

    return cleanup;
  }, [
    localDraftPreview,
    ownerPreview,
    photosExpiresAt,
    prefersReduced,
    previewDraft,
    triggerFallbackOnce,
  ]);

  // Apply live photo edits from the owner editor preview without remounting the 3D world.
  useEffect(() => {
    const stageD = stageDRef.current;
    if (!stageD) return;
    const changedOrders = stageD.updateMemories(mergeChapter13Photos(photos));
    if (changedOrders.length > 0) {
      stageHRef.current?.invalidatePhotoBindings(changedOrders);
    }
  }, [photos]);

  return (
    <div
      ref={containerRef}
      className="relative h-dvh w-full overflow-hidden overscroll-none bg-[#fde8e4]"
      aria-label="Chapter 13 Stage C 3D Character Prototype"
    >
      <h1 className="sr-only">Chapter 13 Stage C 3D Character Prototype</h1>

      <StageCMobileControls
        paused={paused}
        isPortrait={isPortrait}
        animState={`${animState} · ${tierId}`}
        nearestMemoryOrder={nearestMemoryOrder}
        revealedCount={revealedCount}
        completedCount={completedCount}
        completedMemoryOrders={completedOrders}
        arrivalPhase={arrivalPhase}
        nearLockedArchway={nearLockedArchway}
        modalOpen={activeModal !== null}
        insideDestination={insideDestination}
        litCandlesCount={litCandlesCount}
        litCandleIndices={litCandleIndices}
        onLightCandle={handleLightCandle}
        wishPhase={wishPhase}
        extinguishedCount={extinguishedCount}
        extinguishedIndices={extinguishedIndices}
        onExtinguishCandle={handleExtinguishCandle}
        stageHPhase={stageHPhase}
        exhibitionVisitedCount={exhibitionVisitedCount}
        onEnterExhibition={handleEnterExhibition}
        onEnterDedication={handleEnterDedication}
        onSkipArrival={handleSkipArrival}
        onJoystickChange={handleJoystickChange}
        onInteract={handleInteract}
        onTogglePause={() => setPaused((p) => !p)}
        onResetCamera={handleResetCamera}
        onReturn={onReturn}
      />

      <StageHDedicationCard
        visible={stageHPhase === "dedication"}
        dedication={dedication}
        completionPhase={completionState.phase}
        errorMessage={completionState.errorMessage}
        ownerPreview={ownerPreview}
        isChapterCompleted={isChapterCompleted}
        canReturn={Boolean(onReturn)}
        onConfirmCompletion={handleConfirmCompletion}
        onReturnToGarden={handleReturnFromDedication}
      />

      {blackoutOpacity > 0.01 ? (
        <div
          aria-hidden="true"
          data-stage-h-blackout=""
          className="pointer-events-none fixed inset-0 z-50 bg-black"
          style={{ opacity: blackoutOpacity }}
        />
      ) : null}

      <StageDMemoryModal
        entry={activeModal?.entry ?? null}
        previewSrc={activeModal?.previewSrc ?? null}
        onClose={handleCloseModal}
      />

      {contextLost ? (
        <div
          role="alert"
          className="absolute inset-0 z-30 flex items-center justify-center bg-cream-50/90 p-6 text-center text-sm text-ink-800"
        >
          Restoring 3D graphics context…
        </div>
      ) : null}

      {(ownerPreview || stats) && stats && blackoutOpacity < 0.05 ? (
        <div
          data-stage-b-stats=""
          className="pointer-events-none absolute bottom-2 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-xl border border-rose-300/40 bg-white/85 px-3 py-1 font-mono text-[10px] text-ink-800 shadow-sm backdrop-blur-sm sm:text-[11px]"
          style={{ marginBottom: "env(safe-area-inset-bottom)" }}
        >
          {stats.fps} FPS · {stats.drawCalls} calls · {stats.triangles} tris ·{" "}
          {stats.geometries} geo · {stats.textures} tex
        </div>
      ) : null}
    </div>
  );
}
