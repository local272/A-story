import * as THREE from "three";
import { loadCappedPhotoTexture } from "@/lib/ch13-world/asset-pipeline";
import {
  createNeutralMemoryArtwork,
  mergeChapter13Photos,
  STAGE_D_MEMORY_COUNT,
  type StageDMemoryEntry,
} from "@/lib/ch13-world/stage-d-memories";
import type {
  Chapter13MemoryPhoto,
  QualityTierConfig,
} from "@/lib/ch13-world/types";

export interface StageDJourneyOptions {
  onPhotoLoadFailed?: (order: number) => Promise<string | null>;
  onPhotoTextureUpdated?: (order: number) => void;
}

export type MemoryRevealPhase = "hidden" | "lighting" | "revealed";

export interface StageDJourneySnapshot {
  revealedCount: number;
  nearestOrder: number | null;
  progressPct: number;
}

export interface StageDJourneyHandle {
  clampPosition: (pos: THREE.Vector3) => void;
  getNearestMemoryOrder: () => number | null;
  getModalPreviewUrl: (order: number) => string | null;
  getSharedTexture: (order: number) => THREE.Texture | null;
  getMemoryEntry: (order: number) => StageDMemoryEntry | null;
  updateMemories: (memories: StageDMemoryEntry[]) => number[];
  updatePhotoUrls: (photos: Chapter13MemoryPhoto[]) => number[];
  pickMemoryFromRaycaster: (raycaster: THREE.Raycaster) => number | null;
  getSnapshot: () => StageDJourneySnapshot;
  setExhibitionMode: (active: boolean) => void;
  update: (
    elapsedSec: number,
    dt: number,
    charPos: THREE.Vector3,
    prefersReduced: boolean,
    completedOrders?: ReadonlySet<number>,
  ) => void;
  dispose: () => void;
}

interface MemoryFrameRuntime {
  index: number;
  entry: StageDMemoryEntry;
  side: -1 | 1;
  curveT: number;
  group: THREE.Group;
  photoMesh: THREE.Mesh;
  phase: MemoryRevealPhase;
  revealProgress: number;
  textureLoaded: boolean;
  textureLoading: boolean;
  textureRequestId: number;
  modalPreviewUrl: string | null;
  ownedTexture: THREE.Texture | null;
}

const PATH_HALF_WIDTH = 2.6;
const ISLAND_RADIUS = 4.35;
const REVEAL_DISTANCE = 11.5;
const INTERACT_DISTANCE = 5.0;
const CULL_DISTANCE = 18;

/**
 * Refined Stage D winding floating garden path, botanical arch landmarks,
 * upgraded distant sanctuary destination, and 19 alternating memory frames
 * with visibility culling and shared ring/instanced geometry to keep draw calls low.
 */
export function buildStageDJourney(
  scene: THREE.Scene,
  memories: StageDMemoryEntry[],
  tier: QualityTierConfig,
  options?: StageDJourneyOptions,
): StageDJourneyHandle {
  const normalized = memories.slice(0, STAGE_D_MEMORY_COUNT);
  const root = new THREE.Group();
  scene.add(root);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // 1. Winding floating garden path (warm cream for crisp separation from dusty-rose island)
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.02, -1.8),
    new THREE.Vector3(-2.1, 0.12, -9),
    new THREE.Vector3(2.4, 0.22, -18),
    new THREE.Vector3(-2.6, 0.34, -27),
    new THREE.Vector3(2.3, 0.46, -36),
    new THREE.Vector3(-2.0, 0.56, -45),
    new THREE.Vector3(0, 0.72, -55),
  ]);

  const pathSamples = curve.getSpacedPoints(120);

  const pathGeo = new THREE.TubeGeometry(curve, 110, 1.46, 8, false);
  pathGeo.scale(1, 0.08, 1);
  track(pathGeo);
  const pathMat = track(
    new THREE.MeshStandardMaterial({
      color: "#fff7f2",
      roughness: 0.82,
      metalness: 0.02,
      emissive: "#f5c2d1",
      emissiveIntensity: 0.14,
    }),
  );
  const pathMesh = new THREE.Mesh(pathGeo, pathMat);
  pathMesh.receiveShadow = tier.shadowsEnabled;
  root.add(pathMesh);

  // Subtle glowing rose-peach edge trim along the path
  const trimGeo = new THREE.TubeGeometry(curve, 100, 1.54, 6, false);
  trimGeo.scale(1, 0.03, 1);
  track(trimGeo);
  const trimMat = track(
    new THREE.MeshBasicMaterial({
      color: "#f4b0c5",
      transparent: true,
      opacity: 0.52,
    }),
  );
  const trimMesh = new THREE.Mesh(trimGeo, trimMat);
  trimMesh.position.y = -0.02;
  root.add(trimMesh);

  // 2. Progressively illuminated stepping stones
  const stoneCount = 44;
  const stoneGeo = track(new THREE.CylinderGeometry(0.42, 0.48, 0.07, 12));
  const stoneMat = track(
    new THREE.MeshStandardMaterial({
      color: "#fffaf7",
      emissive: "#f2a7be",
      emissiveIntensity: 0.22,
      roughness: 0.65,
    }),
  );
  const stones = new THREE.InstancedMesh(stoneGeo, stoneMat, stoneCount);
  const dummy = new THREE.Object3D();
  const stoneTs: number[] = [];
  const tempColor = new THREE.Color();

  for (let i = 0; i < stoneCount; i++) {
    const t = i / (stoneCount - 1);
    stoneTs.push(t);
    const pt = curve.getPointAt(t);
    dummy.position.set(pt.x, pt.y + 0.05, pt.z);
    dummy.rotation.set(0, t * 4, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    stones.setMatrixAt(i, dummy.matrix);
    stones.setColorAt(i, tempColor.set("#f3d2dd"));
  }
  stones.instanceMatrix.needsUpdate = true;
  if (stones.instanceColor) stones.instanceColor.needsUpdate = true;
  root.add(stones);

  // 3. Asymmetrical layered botanical flower beds & foliage along path curves (2 instanced draw calls)
  const upVec = new THREE.Vector3(0, 1, 0);
  const sideBlossomCount = 72;
  const sideBlossomGeo = track(new THREE.SphereGeometry(0.16, 6, 4));
  sideBlossomGeo.scale(1.15, 0.55, 1.15);
  const sideBlossomMat = track(
    new THREE.MeshStandardMaterial({
      color: "#f6b4c8",
      emissive: "#e37698",
      emissiveIntensity: 0.16,
      roughness: 0.6,
    }),
  );
  const sideBlossoms = new THREE.InstancedMesh(
    sideBlossomGeo,
    sideBlossomMat,
    sideBlossomCount,
  );
  const sideLeafGeo = track(new THREE.SphereGeometry(0.16, 5, 4));
  sideLeafGeo.scale(0.8, 0.25, 1.55);
  const sideLeafMat = track(
    new THREE.MeshStandardMaterial({
      color: "#b7ccb5",
      roughness: 0.8,
    }),
  );
  const sideLeaves = new THREE.InstancedMesh(
    sideLeafGeo,
    sideLeafMat,
    sideBlossomCount,
  );
  const tempRight = new THREE.Vector3();

  for (let i = 0; i < sideBlossomCount; i++) {
    // Cluster 3 flowers per asymmetrical bend bed instead of uniform rows
    const clusterIdx = Math.floor(i / 3);
    const inCluster = i % 3;
    const t = 0.03 + (clusterIdx / (sideBlossomCount / 3 - 1)) * 0.91;
    const side = clusterIdx % 2 === 0 ? -1 : 1;
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    tempRight.crossVectors(tan, upVec).normalize();

    const spreadDist = 1.62 + (inCluster === 1 ? 0.42 : inCluster === 2 ? 0.22 : 0.05);
    const alongJitter = (inCluster - 1) * 0.38;
    const bx = pt.x + tempRight.x * side * spreadDist + tan.x * alongJitter;
    const bz = pt.z + tempRight.z * side * spreadDist + tan.z * alongJitter;
    const heightBoost = inCluster === 1 ? 0.14 : 0.08;

    dummy.position.set(bx, pt.y + heightBoost, bz);
    dummy.rotation.set(0, i * 0.9, 0);
    dummy.scale.setScalar(0.75 + inCluster * 0.25);
    dummy.updateMatrix();
    sideBlossoms.setMatrixAt(i, dummy.matrix);
    sideBlossoms.setColorAt(
      i,
      tempColor.set(inCluster === 0 ? "#fad0c4" : inCluster === 1 ? "#f6b4c8" : "#fff1e6"),
    );

    dummy.position.set(bx, pt.y + 0.03, bz);
    dummy.rotation.set(0, i * 1.3, 0);
    dummy.scale.setScalar(1.0 + (inCluster % 2) * 0.3);
    dummy.updateMatrix();
    sideLeaves.setMatrixAt(i, dummy.matrix);
  }
  sideBlossoms.instanceMatrix.needsUpdate = true;
  if (sideBlossoms.instanceColor) sideBlossoms.instanceColor.needsUpdate = true;
  sideLeaves.instanceMatrix.needsUpdate = true;
  root.add(sideBlossoms);
  root.add(sideLeaves);

  // 3a. Asymmetrical low botanical ground-cover mounds along path curves (1 instanced draw call)
  const pathMoundCount = 28;
  const pathMoundGeo = track(new THREE.SphereGeometry(0.58, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5));
  pathMoundGeo.scale(1.3, 0.26, 1.0);
  const pathMoundMat = track(
    new THREE.MeshStandardMaterial({
      color: "#d4e4d2",
      emissive: "#c8dcc6",
      emissiveIntensity: 0.1,
      roughness: 0.9,
    }),
  );
  const pathMounds = new THREE.InstancedMesh(
    pathMoundGeo,
    pathMoundMat,
    pathMoundCount,
  );
  for (let i = 0; i < pathMoundCount; i++) {
    const t = 0.04 + (i / (pathMoundCount - 1)) * 0.9;
    const side = i % 2 === 0 ? -1 : 1;
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    tempRight.crossVectors(tan, upVec).normalize();
    const dist = 1.9 + (i % 3) * 0.28;
    dummy.position.set(pt.x + tempRight.x * side * dist, pt.y - 0.02, pt.z + tempRight.z * side * dist);
    dummy.rotation.set(0, i * 0.7, 0);
    dummy.scale.set(0.85 + (i % 3) * 0.2, 0.9 + (i % 2) * 0.25, 0.85 + (i % 2) * 0.2);
    dummy.updateMatrix();
    pathMounds.setMatrixAt(i, dummy.matrix);
    pathMounds.setColorAt(i, tempColor.set(i % 2 === 0 ? "#cde0cc" : "#f5d7e0"));
  }
  if (pathMounds.instanceColor) pathMounds.instanceColor.needsUpdate = true;
  pathMounds.instanceMatrix.needsUpdate = true;
  root.add(pathMounds);

  // 3b. Twelve delicate illuminated garden lanterns along path curves (2 instanced draw calls)
  const lanternCount = 12;
  const lanternStemGeo = track(new THREE.CylinderGeometry(0.025, 0.035, 0.95, 6));
  const lanternStemMat = track(
    new THREE.MeshStandardMaterial({
      color: "#d9b4c0",
      roughness: 0.7,
    }),
  );
  const lanternStems = new THREE.InstancedMesh(
    lanternStemGeo,
    lanternStemMat,
    lanternCount,
  );
  const lanternOrbGeo = track(new THREE.SphereGeometry(0.11, 8, 6));
  const lanternOrbMat = track(
    new THREE.MeshBasicMaterial({
      color: "#fff4de",
      transparent: true,
      opacity: 0.92,
    }),
  );
  const lanternOrbs = new THREE.InstancedMesh(
    lanternOrbGeo,
    lanternOrbMat,
    lanternCount,
  );
  for (let i = 0; i < lanternCount; i++) {
    const t = 0.07 + (i / (lanternCount - 1)) * 0.85;
    const side = i % 2 === 0 ? 1 : -1;
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    tempRight.crossVectors(tan, upVec).normalize();
    const lx = pt.x + tempRight.x * side * 1.85;
    const lz = pt.z + tempRight.z * side * 1.85;
    dummy.position.set(lx, pt.y + 0.45, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    lanternStems.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx, pt.y + 0.98, lz);
    dummy.updateMatrix();
    lanternOrbs.setMatrixAt(i, dummy.matrix);
  }
  lanternStems.instanceMatrix.needsUpdate = true;
  lanternOrbs.instanceMatrix.needsUpdate = true;
  root.add(lanternStems);
  root.add(lanternOrbs);

  // 4. Two slender garden arch landmarks along the path (1 instanced draw call)
  const archLandmarkGeo = track(new THREE.TorusGeometry(2.15, 0.07, 10, 32, Math.PI));
  const archLandmarkMat = track(
    new THREE.MeshStandardMaterial({
      color: "#fff5f0",
      emissive: "#f4b0c5",
      emissiveIntensity: 0.26,
      roughness: 0.5,
    }),
  );
  const archLandmarkTs = [0.34, 0.68];
  const archLandmarks = new THREE.InstancedMesh(
    archLandmarkGeo,
    archLandmarkMat,
    archLandmarkTs.length,
  );
  const archHelper = new THREE.Object3D();
  for (let i = 0; i < archLandmarkTs.length; i++) {
    const pt = curve.getPointAt(archLandmarkTs[i]);
    const tan = curve.getTangentAt(archLandmarkTs[i]).normalize();
    archHelper.position.set(pt.x, pt.y + 0.15, pt.z);
    archHelper.lookAt(pt.x + tan.x, pt.y + 0.15, pt.z + tan.z);
    archHelper.scale.setScalar(1);
    archHelper.updateMatrix();
    archLandmarks.setMatrixAt(i, archHelper.matrix);
  }
  archLandmarks.instanceMatrix.needsUpdate = true;
  root.add(archLandmarks);

  // 5. Upgraded distant sanctuary destination (tall welcoming double-arch gateway)
  const destGroup = new THREE.Group();
  destGroup.position.set(0, 0.68, -56.4);
  root.add(destGroup);

  const destBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(4.6, 4.0, 0.56, 32)),
    track(
      new THREE.MeshStandardMaterial({
        color: "#f7dce4",
        emissive: "#f2a9bf",
        emissiveIntensity: 0.16,
        roughness: 0.85,
      }),
    ),
  );
  destBase.position.y = -0.34;
  destGroup.add(destBase);

  const destArches = new THREE.InstancedMesh(
    track(new THREE.TorusGeometry(3.25, 0.11, 10, 36, Math.PI)),
    archLandmarkMat,
    2,
  );
  dummy.position.set(0, 0.15, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1.02, 1.24, 1);
  dummy.updateMatrix();
  destArches.setMatrixAt(0, dummy.matrix);
  dummy.position.set(0, 0.15, 0.65);
  dummy.scale.set(0.8, 1.04, 1);
  dummy.updateMatrix();
  destArches.setMatrixAt(1, dummy.matrix);
  destArches.instanceMatrix.needsUpdate = true;
  destGroup.add(destArches);

  const beaconOrb = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.24, 14, 14)),
    track(
      new THREE.MeshBasicMaterial({
        color: "#fff4e4",
        transparent: true,
        opacity: 0.85,
      }),
    ),
  );
  beaconOrb.position.set(0, 3.85, 0);
  destGroup.add(beaconOrb);

  // 6. Refined shared geometries for the 19 Memory Frames + 1 shared highlight ring
  const frameOuterGeo = track(new THREE.BoxGeometry(1.52, 1.88, 0.08));
  const photoPlaneGeo = track(new THREE.PlaneGeometry(1.26, 1.58));
  const lightOrbGeo = track(new THREE.SphereGeometry(0.24, 12, 12));
  const sharedRingGeo = track(new THREE.RingGeometry(0.95, 1.1, 32));

  const sharedRingMat = track(
    new THREE.MeshBasicMaterial({
      color: "#f59cb8",
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.7,
    }),
  );
  const sharedHighlightRing = new THREE.Mesh(sharedRingGeo, sharedRingMat);
  sharedHighlightRing.rotation.x = -Math.PI / 2;
  sharedHighlightRing.visible = false;
  root.add(sharedHighlightRing);

  const frameBaseMat = track(
    new THREE.MeshStandardMaterial({
      color: "#fff8f4",
      emissive: "#f2a9bf",
      emissiveIntensity: 0.18,
      roughness: 0.48,
      metalness: 0.04,
    }),
  );
  const frameInstancedMesh = new THREE.InstancedMesh(
    frameOuterGeo,
    frameBaseMat,
    normalized.length,
  );
  frameInstancedMesh.frustumCulled = false;
  root.add(frameInstancedMesh);

  const orbBaseMat = track(
    new THREE.MeshBasicMaterial({
      color: "#fff4e6",
      transparent: true,
      opacity: 0.85,
    }),
  );
  const orbInstancedMesh = new THREE.InstancedMesh(
    lightOrbGeo,
    orbBaseMat,
    normalized.length,
  );
  orbInstancedMesh.frustumCulled = false;
  root.add(orbInstancedMesh);

  const abortController = new AbortController();
  const frames: MemoryFrameRuntime[] = [];
  const pickMeshes: THREE.Mesh[] = [];

  for (let i = 0; i < normalized.length; i++) {
    const entry = normalized[i];
    const side: -1 | 1 = entry.order % 2 === 1 ? -1 : 1;
    const t = 0.05 + (i / (STAGE_D_MEMORY_COUNT - 1)) * 0.88;
    const pt = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    tempRight.crossVectors(tangent, upVec).normalize();

    const frameGroup = new THREE.Group();
    const offset = 2.45;
    frameGroup.position.set(
      pt.x + tempRight.x * side * offset,
      pt.y + 1.48,
      pt.z + tempRight.z * side * offset,
    );
    frameGroup.lookAt(pt.x, pt.y + 1.4, pt.z);
    frameGroup.updateMatrixWorld(true);
    root.add(frameGroup);

    const pMat = track(
      new THREE.MeshBasicMaterial({
        color: "#ffffff",
        transparent: true,
        opacity: 0,
      }),
    );
    const photoMesh = new THREE.Mesh(photoPlaneGeo, pMat);
    photoMesh.position.z = 0.046;
    photoMesh.visible = false;
    photoMesh.userData.memoryOrder = entry.order;
    frameGroup.add(photoMesh);
    pickMeshes.push(photoMesh);

    // Initialize instanced matrices at scale 0 (hidden)
    dummy.position.copy(frameGroup.position);
    dummy.quaternion.copy(frameGroup.quaternion);
    dummy.scale.setScalar(0);
    dummy.updateMatrix();
    frameInstancedMesh.setMatrixAt(i, dummy.matrix);
    orbInstancedMesh.setMatrixAt(i, dummy.matrix);

    frames.push({
      index: i,
      entry,
      side,
      curveT: t,
      group: frameGroup,
      photoMesh,
      phase: "hidden",
      revealProgress: 0,
      textureLoaded: false,
      textureLoading: false,
      textureRequestId: 0,
      modalPreviewUrl: entry.imageSrc,
      ownedTexture: null,
    });
  }
  frameInstancedMesh.instanceMatrix.needsUpdate = true;
  orbInstancedMesh.instanceMatrix.needsUpdate = true;

  let maxProgressT = 0;
  let lastStoneProgressT = -1;
  let lastBestOrder: number | null = -1;
  let nearestOrder: number | null = null;
  let revealedCount = 0;

  const disposeOwnedTexture = (rt: MemoryFrameRuntime) => {
    if (!rt.ownedTexture) return;
    try {
      rt.ownedTexture.dispose();
    } catch {
      // Ignore disposal errors.
    }
    rt.ownedTexture = null;
  };

  const ensureFrameTexture = (rt: MemoryFrameRuntime) => {
    if (rt.textureLoaded || rt.textureLoading) return;
    rt.textureLoading = true;
    const requestId = ++rt.textureRequestId;
    const isCurrentRequest = () =>
      !abortController.signal.aborted && rt.textureRequestId === requestId;

    const applyFallback = () => {
      if (!isCurrentRequest()) return;
      disposeOwnedTexture(rt);
      const artwork = createNeutralMemoryArtwork(rt.entry.order);
      rt.ownedTexture = artwork.texture;
      rt.modalPreviewUrl = artwork.dataUrl;
      const mat = rt.photoMesh.material as THREE.MeshBasicMaterial;
      mat.map = artwork.texture;
      mat.needsUpdate = true;
      rt.textureLoaded = true;
      rt.textureLoading = false;
      options?.onPhotoTextureUpdated?.(rt.entry.order);
    };

    if (!rt.entry.imageSrc) {
      applyFallback();
      return;
    }

    loadCappedPhotoTexture(
      rt.entry.imageSrc,
      tier.maxPhotoEdgePx,
      abortController.signal,
    )
      .then((tex) => {
        if (!isCurrentRequest()) {
          tex.dispose();
          return;
        }
        disposeOwnedTexture(rt);
        rt.ownedTexture = tex;
        rt.modalPreviewUrl = rt.entry.imageSrc;
        const mat = rt.photoMesh.material as THREE.MeshBasicMaterial;
        mat.map = tex;
        mat.needsUpdate = true;
        rt.textureLoaded = true;
        rt.textureLoading = false;
        options?.onPhotoTextureUpdated?.(rt.entry.order);
      })
      .catch(async () => {
        if (!isCurrentRequest()) return;
        const refreshedUrl = options?.onPhotoLoadFailed
          ? await options.onPhotoLoadFailed(rt.entry.order).catch(() => null)
          : null;
        if (!isCurrentRequest()) return;

        if (refreshedUrl) {
          try {
            const tex = await loadCappedPhotoTexture(
              refreshedUrl,
              tier.maxPhotoEdgePx,
              abortController.signal,
            );
            if (!isCurrentRequest()) {
              tex.dispose();
              return;
            }
            disposeOwnedTexture(rt);
            rt.entry.imageSrc = refreshedUrl;
            rt.modalPreviewUrl = refreshedUrl;
            rt.ownedTexture = tex;
            const mat = rt.photoMesh.material as THREE.MeshBasicMaterial;
            mat.map = tex;
            mat.needsUpdate = true;
            rt.textureLoaded = true;
            rt.textureLoading = false;
            options?.onPhotoTextureUpdated?.(rt.entry.order);
            return;
          } catch {
            // Fall through to neutral unavailable artwork
          }
        }

        if (isCurrentRequest()) {
          applyFallback();
        }
      });
  };

  const applyMemories = (nextMemories: StageDMemoryEntry[]): number[] => {
    const byOrder = new Map<number, StageDMemoryEntry>();
    for (const memory of nextMemories) {
      byOrder.set(memory.order, memory);
    }
    const changedOrders: number[] = [];

    for (const rt of frames) {
      const next = byOrder.get(rt.entry.order);
      if (!next) continue;

      const nextEnabled = next.enabled !== false;
      const nextSrc = nextEnabled && next.imageSrc ? next.imageSrc : null;
      const nextAlt = next.alt ?? "";
      const imageChanged = rt.entry.imageSrc !== nextSrc;
      const metadataChanged =
        rt.entry.id !== next.id ||
        rt.entry.enabled !== nextEnabled ||
        rt.entry.caption !== next.caption ||
        rt.entry.alt !== nextAlt;
      if (!imageChanged && !metadataChanged) continue;

      rt.entry.id = next.id;
      rt.entry.enabled = nextEnabled;
      rt.entry.caption = next.caption;
      rt.entry.alt = nextAlt;
      rt.entry.imageSrc = nextSrc;
      changedOrders.push(rt.entry.order);

      if (!imageChanged) continue;

      rt.textureRequestId += 1;
      rt.textureLoaded = false;
      rt.textureLoading = false;
      rt.modalPreviewUrl = nextSrc;

      // Removal clears the old texture at once. Replacement keeps the old
      // texture on screen until the new one loads, then swaps and disposes it.
      if (!nextSrc) {
        disposeOwnedTexture(rt);
        const mat = rt.photoMesh.material as THREE.MeshBasicMaterial;
        mat.map = null;
        mat.needsUpdate = true;
      }
      if (rt.phase === "lighting" || rt.phase === "revealed") {
        ensureFrameTexture(rt);
      }
    }

    return changedOrders;
  };

  const clampPosition = (pos: THREE.Vector3) => {
    const islandDist = Math.hypot(pos.x, pos.z);
    if (pos.z >= -2.0 && islandDist <= ISLAND_RADIUS) {
      pos.y = 0;
      return;
    }

    let bestDistSq = Infinity;
    let bestIdx = 0;
    for (let i = 0; i < pathSamples.length; i++) {
      const s = pathSamples[i];
      const dx = pos.x - s.x;
      const dz = pos.z - s.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }

    const closest = pathSamples[bestIdx];
    const dx = pos.x - closest.x;
    const dz = pos.z - closest.z;
    const dist = Math.hypot(dx, dz);
    if (dist > PATH_HALF_WIDTH) {
      const scale = PATH_HALF_WIDTH / dist;
      pos.x = closest.x + dx * scale;
      pos.z = closest.z + dz * scale;
    }
    pos.y = closest.y;
  };

  const update = (
    elapsedSec: number,
    dt: number,
    charPos: THREE.Vector3,
    prefersReduced: boolean,
    completedOrders?: ReadonlySet<number>,
  ) => {
    const motionScale = prefersReduced ? 0.2 : 1;

    for (let i = 0; i < pathSamples.length; i++) {
      const s = pathSamples[i];
      const d = Math.hypot(charPos.x - s.x, charPos.z - s.z);
      if (d < 4.5) {
        const t = i / (pathSamples.length - 1);
        if (t > maxProgressT) maxProgressT = t;
      }
    }

    if (Math.abs(maxProgressT - lastStoneProgressT) > 0.002) {
      lastStoneProgressT = maxProgressT;
      for (let i = 0; i < stoneCount; i++) {
        const lit = stoneTs[i] <= maxProgressT + 0.08;
        stones.setColorAt(i, tempColor.set(lit ? "#fffaf7" : "#f0cad6"));
      }
      if (stones.instanceColor) stones.instanceColor.needsUpdate = true;
    }

    beaconOrb.scale.setScalar(1 + Math.sin(elapsedSec * 1.8) * 0.1 * motionScale);

    let bestUncompletedOrder: number | null = null;
    let bestUncompletedFrame: MemoryFrameRuntime | null = null;
    let bestUncompletedDist = INTERACT_DISTANCE;
    let bestCompletedOrder: number | null = null;
    let bestCompletedFrame: MemoryFrameRuntime | null = null;
    let bestCompletedDist = INTERACT_DISTANCE;
    let currentRevealed = 0;

    for (const rt of frames) {
      const dist = Math.hypot(
        charPos.x - rt.group.position.x,
        charPos.z - rt.group.position.z,
      );

      if (rt.phase === "hidden" && dist <= REVEAL_DISTANCE) {
        rt.phase = "lighting";
        ensureFrameTexture(rt);
      }

      if (rt.phase === "lighting" || rt.phase === "revealed") {
        rt.revealProgress = Math.min(
          1,
          rt.revealProgress + dt * (prefersReduced ? 3.5 : 1.15),
        );
        if (rt.revealProgress >= 1) {
          rt.phase = "revealed";
        }
        currentRevealed += 1;
      }

      const pMat = rt.photoMesh.material as THREE.MeshBasicMaterial;

      // Visibility culling for unrevealed or distant frames (draw-call optimization)
      if (rt.phase === "hidden" || dist > CULL_DISTANCE) {
        rt.photoMesh.visible = false;
        dummy.position.copy(rt.group.position);
        dummy.quaternion.copy(rt.group.quaternion);
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        frameInstancedMesh.setMatrixAt(rt.index, dummy.matrix);
        orbInstancedMesh.setMatrixAt(rt.index, dummy.matrix);
      } else {
        const p = rt.revealProgress;
        const orbScale =
          p < 0.45
            ? (p / 0.45) * (0.6 + p * 1.4)
            : Math.max(0, 1 - (p - 0.45) / 0.4) * (0.6 + p * 1.4);

        const frameFade = THREE.MathUtils.clamp((p - 0.25) / 0.5, 0, 1);
        const bobY =
          Math.sin(elapsedSec * 1.3 + rt.entry.order * 0.5) * 0.055 * motionScale;

        dummy.position.set(
          rt.group.position.x,
          rt.group.position.y + bobY,
          rt.group.position.z,
        );
        dummy.quaternion.copy(rt.group.quaternion);
        dummy.scale.setScalar(frameFade > 0.01 ? 0.84 + frameFade * 0.16 : 0);
        dummy.updateMatrix();
        frameInstancedMesh.setMatrixAt(rt.index, dummy.matrix);

        dummy.position.copy(rt.group.position);
        dummy.scale.setScalar(orbScale > 0.02 ? orbScale : 0);
        dummy.updateMatrix();
        orbInstancedMesh.setMatrixAt(rt.index, dummy.matrix);

        const photoFade = THREE.MathUtils.clamp((p - 0.45) / 0.55, 0, 1);
        rt.photoMesh.visible = photoFade > 0.01;
        pMat.opacity = photoFade;
        rt.photoMesh.position.y = bobY;
      }

      if (rt.phase !== "hidden") {
        const isCompleted = completedOrders?.has(rt.entry.order) ?? false;
        if (!isCompleted && dist < bestUncompletedDist) {
          bestUncompletedDist = dist;
          bestUncompletedOrder = rt.entry.order;
          bestUncompletedFrame = rt;
        } else if (isCompleted && dist < bestCompletedDist) {
          bestCompletedDist = dist;
          bestCompletedOrder = rt.entry.order;
          bestCompletedFrame = rt;
        }
      }
    }

    const bestOrder = bestUncompletedOrder ?? bestCompletedOrder;
    const bestFrame = bestUncompletedFrame ?? bestCompletedFrame;

    if (bestOrder !== lastBestOrder) {
      lastBestOrder = bestOrder;
      for (const rt of frames) {
        frameInstancedMesh.setColorAt(
          rt.index,
          tempColor.set(bestOrder === rt.entry.order ? "#ffeef4" : "#fff8f4"),
        );
      }
      if (frameInstancedMesh.instanceColor) {
        frameInstancedMesh.instanceColor.needsUpdate = true;
      }
    }
    frameInstancedMesh.instanceMatrix.needsUpdate = true;
    orbInstancedMesh.instanceMatrix.needsUpdate = true;

    if (bestFrame) {
      sharedHighlightRing.visible = true;
      sharedHighlightRing.position.set(
        bestFrame.group.position.x,
        bestFrame.group.position.y - 1.28,
        bestFrame.group.position.z,
      );
      sharedRingMat.opacity =
        0.55 + Math.sin(elapsedSec * 3.5) * 0.2 * motionScale;
    } else {
      sharedHighlightRing.visible = false;
    }

    nearestOrder = bestOrder;
    revealedCount = currentRevealed;
  };

  const pickMemoryFromRaycaster = (raycaster: THREE.Raycaster): number | null => {
    const hits = raycaster.intersectObjects(pickMeshes, false);
    for (const hit of hits) {
      if (hit.object.visible && typeof hit.object.userData.memoryOrder === "number") {
        return hit.object.userData.memoryOrder as number;
      }
    }
    return null;
  };

  const dispose = () => {
    abortController.abort();
    for (const rt of frames) {
      rt.ownedTexture?.dispose();
    }
    for (const item of disposables) {
      item.dispose();
    }
    scene.remove(root);
  };

  return {
    clampPosition,
    getNearestMemoryOrder: () => nearestOrder,
    getModalPreviewUrl: (order: number) =>
      frames.find((f) => f.entry.order === order)?.modalPreviewUrl ?? null,
    getSharedTexture: (order: number) =>
      frames.find((f) => f.entry.order === order)?.ownedTexture ?? null,
    getMemoryEntry: (order: number) =>
      frames.find((f) => f.entry.order === order)?.entry ?? null,
    updateMemories: (memories: StageDMemoryEntry[]) => applyMemories(memories),
    updatePhotoUrls: (photos: Chapter13MemoryPhoto[]) =>
      applyMemories(mergeChapter13Photos(photos)),
    pickMemoryFromRaycaster,
    getSnapshot: () => ({
      revealedCount,
      nearestOrder,
      progressPct: Math.round(maxProgressT * 100),
    }),
    setExhibitionMode: (active: boolean) => {
      root.visible = !active;
    },
    update,
    dispose,
  };
}
