import * as THREE from "three";
import type { Chapter13MemoryPhoto } from "@/lib/ch13-world/types";

export interface StageDMemoryEntry {
  id: string;
  order: number;
  imageSrc: string | null;
  caption?: string;
  alt?: string;
  enabled: boolean;
}

export const STAGE_D_MEMORY_COUNT = 19;

/**
 * Generates the default 19 neutral memory slots.
 * Alternating left/right placement is derived from `order` (odd = left, even = right).
 * Contains no personal photos, captions, or relationship history.
 */
export function createDefaultStageDMemories(
  overrides?: Partial<Record<number, Partial<StageDMemoryEntry>>>,
): StageDMemoryEntry[] {
  return Array.from({ length: STAGE_D_MEMORY_COUNT }, (_, idx) => {
    const order = idx + 1;
    const padded = String(order).padStart(2, "0");
    const override = overrides?.[order];
    return {
      id: override?.id ?? `ch13-memory-${padded}`,
      order,
      imageSrc: override?.imageSrc ?? null,
      caption: override?.caption,
      alt: override?.alt ?? "",
      enabled: override?.enabled ?? true,
    };
  });
}

/**
 * Merges server-resolved Chapter13MemoryPhoto entries onto the 19 deterministic slots.
 * Preserves exact order (1..19) and treats disabled or unassigned slots as null imageSrc.
 */
export function mergeChapter13Photos(
  photos?: Chapter13MemoryPhoto[],
): StageDMemoryEntry[] {
  if (!photos || photos.length === 0) {
    return createDefaultStageDMemories();
  }
  const byOrder = new Map<number, Chapter13MemoryPhoto>();
  for (const photo of photos) {
    if (photo.order >= 1 && photo.order <= STAGE_D_MEMORY_COUNT) {
      byOrder.set(photo.order, photo);
    }
  }
  return Array.from({ length: STAGE_D_MEMORY_COUNT }, (_, idx) => {
    const order = idx + 1;
    const padded = String(order).padStart(2, "0");
    const photo = byOrder.get(order);
    const enabled = photo ? photo.enabled !== false : true;
    const signedUrl =
      photo && enabled && photo.signedUrl ? photo.signedUrl : null;
    return {
      id: photo?.id || `memory-${padded}`,
      order,
      imageSrc: signedUrl,
      caption: photo?.caption || undefined,
      alt: photo?.alt ?? "",
      enabled,
    };
  });
}

/**
 * Renders a neutral, clearly numbered blush-cream placeholder image onto a canvas
 * and returns both a THREE.CanvasTexture (for 3D frame) and a data URL (for enlarged modal).
 */
export function createNeutralMemoryArtwork(order: number): {
  texture: THREE.CanvasTexture;
  dataUrl: string;
} {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // Soft cream-blush gradient
    const bg = ctx.createLinearGradient(0, 0, 512, 640);
    bg.addColorStop(0, "#fffaf6");
    bg.addColorStop(0.55, "#fde8e4");
    bg.addColorStop(1, "#f8d3de");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 640);

    // Subtle inner hairline border
    ctx.strokeStyle = "rgba(196, 84, 120, 0.28)";
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 28, 456, 584);

    // Soft glowing center halo
    const halo = ctx.createRadialGradient(256, 290, 12, 256, 290, 175);
    halo.addColorStop(0, "rgba(255, 255, 255, 0.92)");
    halo.addColorStop(0.65, "rgba(250, 214, 219, 0.4)");
    halo.addColorStop(1, "rgba(250, 214, 219, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(256, 290, 175, 0, Math.PI * 2);
    ctx.fill();

    // Minimal botanical emblem (4-petal blossom)
    ctx.save();
    ctx.translate(256, 255);
    ctx.fillStyle = "rgba(217, 107, 142, 0.28)";
    for (let p = 0; p < 4; p++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.ellipse(0, -28, 16, 28, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(217, 107, 142, 0.55)";
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Neutral slot label
    const label = `MEMORY ${String(order).padStart(2, "0")}`;
    ctx.fillStyle = "#8a3c56";
    ctx.font = "600 28px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(label, 256, 365);

    ctx.fillStyle = "rgba(138, 60, 86, 0.65)";
    ctx.font = "400 16px system-ui, sans-serif";
    ctx.fillText("Keepsake unavailable", 256, 400);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  return {
    texture,
    dataUrl: canvas.toDataURL("image/png"),
  };
}
