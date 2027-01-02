/**
 * Pure scratched-area measurement helper for Chapter 7 (Scratch Cards).
 * Threshold of 0.45 (45% cleared) ensures the guest physically scratches across
 * the message before the remaining foil edges dissolve.
 */
export const SCRATCH_REVEAL_THRESHOLD = 0.4;

export function computeScratchedRatio(
  rgbaData: Uint8ClampedArray | number[],
  pixelStride = 4,
): number {
  const step = Math.max(1, pixelStride) * 4;
  let sampled = 0;
  let cleared = 0;

  for (let i = 3; i < rgbaData.length; i += step) {
    sampled += 1;
    if (rgbaData[i] < 64) {
      cleared += 1;
    }
  }

  return sampled > 0 ? cleared / sampled : 0;
}
