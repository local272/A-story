/**
 * Core contracts for Chapter 13 ("A Little Heaven of Her Own") 3D World.
 * Stage A scaffolding — isolated from BirthdayCakeExperience.tsx.
 */

export type Chapter13SceneId =
  | "world-awakening"
  | "distant-cake"
  | "journey-begins"
  | "nineteen-memories"
  | "grand-arrival"
  | "birthday-wish"
  | "candle-lighting"
  | "candle-blowout"
  | "memory-exhibition"
  | "final-dedication";

export type QualityTierId = "mid-mobile" | "high-mobile" | "desktop";

export interface QualityTierConfig {
  id: QualityTierId;
  maxDpr: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  bloomEnabled: boolean;
  maxPhotoEdgePx: number;
  petalCount: number;
  butterflyCount: number;
  lightCount: number;
}

export type CandleInteractionState =
  | "unlit"
  | "lighting"
  | "lit"
  | "extinguishing"
  | "out";

export interface Chapter13MemoryPhoto {
  id: string;
  order: number;
  signedUrl: string;
  alt: string;
  caption?: string;
  aspectRatio?: number;
  enabled?: boolean;
}

export interface Chapter13RenderStats {
  fps: number;
  drawCalls: number;
  triangles: number;
  textures: number;
  geometries: number;
}

export interface Chapter13DedicationCopy {
  eyebrow?: string;
  heading?: string;
  message?: string;
  closing?: string;
}

export interface Chapter13WorldProps {
  photos?: Chapter13MemoryPhoto[];
  dedication?: Chapter13DedicationCopy;
  photosExpiresAt?: string | null;
  previewDraft?: boolean;
  /** Live unsaved editor draft: trust local photos and do not fetch the saved draft. */
  localDraftPreview?: boolean;
  onCompleted?: (slug: string) => boolean | void;
  onReturn?: () => void;
  onWebGLUnavailable?: () => void;
  isChapterCompleted?: boolean;
  ownerPreview?: boolean;
}
