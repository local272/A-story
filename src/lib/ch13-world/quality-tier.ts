import type { QualityTierConfig, QualityTierId } from "@/lib/ch13-world/types";

export const QUALITY_TIER_CONFIGS: Record<QualityTierId, QualityTierConfig> = {
  "mid-mobile": {
    id: "mid-mobile",
    maxDpr: 1.5,
    shadowsEnabled: false,
    shadowMapSize: 0,
    bloomEnabled: false,
    maxPhotoEdgePx: 768,
    petalCount: 80,
    butterflyCount: 12,
    lightCount: 60,
  },
  "high-mobile": {
    id: "high-mobile",
    maxDpr: 2.0,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    bloomEnabled: false,
    maxPhotoEdgePx: 1024,
    petalCount: 180,
    butterflyCount: 20,
    lightCount: 120,
  },
  desktop: {
    id: "desktop",
    maxDpr: 2.0,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    bloomEnabled: true,
    maxPhotoEdgePx: 1280,
    petalCount: 350,
    butterflyCount: 30,
    lightCount: 200,
  },
};

export interface QualityTierInput {
  innerWidth: number;
  innerHeight: number;
  isCoarsePointer: boolean;
  deviceMemory?: number;
  hardwareConcurrency?: number;
}

/**
 * Pure quality-tier resolver.
 * - Narrow viewports (< 768px) are always mobile candidates even with a fine pointer.
 * - Tablets (768px..1023px or coarse >= 768px) receive `high-mobile`.
 * - Desktops (>= 1024px with fine pointer) receive `desktop`.
 */
export function resolveInitialQualityTier(
  input: QualityTierInput,
): QualityTierConfig {
  const minEdge = Math.min(input.innerWidth, input.innerHeight);
  const deviceMemory = input.deviceMemory ?? 4;
  const hardwareConcurrency = input.hardwareConcurrency ?? 4;

  if (input.innerWidth < 768 || (input.isCoarsePointer && minEdge <= 430)) {
    if (deviceMemory <= 4 || hardwareConcurrency <= 6) {
      return QUALITY_TIER_CONFIGS["mid-mobile"];
    }
    return QUALITY_TIER_CONFIGS["high-mobile"];
  }

  if (!input.isCoarsePointer && input.innerWidth >= 1024) {
    return QUALITY_TIER_CONFIGS.desktop;
  }

  return QUALITY_TIER_CONFIGS["high-mobile"];
}

/**
 * Selects a starting quality tier from viewport, pointer, and device memory hints.
 * Never throws in SSR or restricted browser contexts.
 */
export function detectInitialQualityTier(): QualityTierConfig {
  if (typeof window === "undefined") {
    return QUALITY_TIER_CONFIGS["mid-mobile"];
  }

  const isCoarsePointer = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  const deviceMemory =
    (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  const hardwareConcurrency = navigator.hardwareConcurrency ?? 4;

  return resolveInitialQualityTier({
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    isCoarsePointer,
    deviceMemory,
    hardwareConcurrency,
  });
}
