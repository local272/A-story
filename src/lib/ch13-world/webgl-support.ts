export type WebGLSupportStatus = "checking" | "supported" | "unavailable";

export interface WebGLProbeDocument {
  createElement: (tagName: string) => {
    getContext?: (contextId: string) => unknown;
  };
}

const documentProbeCache = new WeakMap<object, "supported" | "unavailable">();

/**
 * Safely detects WebGL availability without touching browser globals during SSR
 * and without creating redundant WebGL contexts for the same document.
 */
export function probeWebGLSupport(
  doc: WebGLProbeDocument | undefined = typeof document !== "undefined"
    ? document
    : undefined,
): "supported" | "unavailable" {
  if (!doc) return "unavailable";

  const cached = documentProbeCache.get(doc as object);
  if (cached) return cached;

  let result: "supported" | "unavailable" = "unavailable";
  try {
    const canvas = doc.createElement("canvas");
    if (canvas && typeof canvas.getContext === "function") {
      const ctx =
        canvas.getContext("webgl2") ||
        canvas.getContext("webgl") ||
        canvas.getContext("experimental-webgl");
      if (ctx) {
        result = "supported";
      }
    }
  } catch {
    result = "unavailable";
  }

  documentProbeCache.set(doc as object, result);
  return result;
}
