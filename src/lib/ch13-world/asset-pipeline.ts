import * as THREE from "three";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";

export interface Ch13AssetLoaders {
  gltfLoader: GLTFLoader;
  dracoLoader: DRACOLoader;
  ktx2Loader: KTX2Loader;
  loadGlb: (url: string) => Promise<GLTF>;
  dispose: () => void;
}

/**
 * Creates a configured glTF 2.0 loader pipeline with local Draco and KTX2 decoders
 * located under `/draco/` and `/basis/`.
 */
export function createCh13AssetLoaders(
  renderer: THREE.WebGLRenderer,
): Ch13AssetLoaders {
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath("/draco/");

  const ktx2Loader = new KTX2Loader();
  ktx2Loader.setTranscoderPath("/basis/");
  ktx2Loader.detectSupport(renderer);

  const gltfLoader = new GLTFLoader();
  gltfLoader.setDRACOLoader(dracoLoader);
  gltfLoader.setKTX2Loader(ktx2Loader);

  return {
    gltfLoader,
    dracoLoader,
    ktx2Loader,
    loadGlb: (url: string) => gltfLoader.loadAsync(url),
    dispose: () => {
      dracoLoader.dispose();
      ktx2Loader.dispose();
    },
  };
}

/**
 * Loads and downscales an image URL into a single reusable GPU texture,
 * capped to `maxEdgePx` so the same texture can be shared between Scene 4 and Scene 9.
 */
export async function loadCappedPhotoTexture(
  url: string,
  maxEdgePx: number,
  signal?: AbortSignal,
): Promise<THREE.Texture> {
  const response = await fetch(url, { signal, mode: "cors" });
  if (!response.ok) {
    throw new Error(`Photo fetch failed (${response.status})`);
  }

  const blob = await response.blob();
  const bitmap = await createImageBitmap(blob);

  try {
    const scale = Math.min(1, maxEdgePx / Math.max(bitmap.width, bitmap.height));
    const targetW = Math.max(1, Math.round(bitmap.width * scale));
    const targetH = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("2D canvas context unavailable for texture resize");
    }
    ctx.drawImage(bitmap, 0, 0, targetW, targetH);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return texture;
  } finally {
    bitmap.close();
  }
}

/**
 * Recursively disposes geometries, materials, and textures under an Object3D subtree.
 */
export function disposeObject3DSubtree(root: THREE.Object3D): void {
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const material = mesh.material;
    if (Array.isArray(material)) {
      material.forEach(disposeMaterial);
    } else if (material) {
      disposeMaterial(material);
    }
  });
}

function disposeMaterial(material: THREE.Material): void {
  const record = material as unknown as Record<string, unknown>;
  for (const value of Object.values(record)) {
    if (value instanceof THREE.Texture) {
      value.dispose();
    }
  }
  material.dispose();
}
