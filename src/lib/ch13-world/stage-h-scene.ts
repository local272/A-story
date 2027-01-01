import * as THREE from "three";
import {
  createNeutralMemoryArtwork,
  STAGE_D_MEMORY_COUNT,
  type StageDMemoryEntry,
} from "@/lib/ch13-world/stage-d-memories";
import type { StageHState } from "@/lib/ch13-world/stage-h-exhibition";

export interface StageHSceneHandle {
  exhibitionCenter: THREE.Vector3;
  getNearestExhibitionOrder: () => number | null;
  getModalPreviewUrl: (order: number) => string | null;
  getMemoryEntry: (order: number) => StageDMemoryEntry | null;
  invalidatePhotoBindings: (orders?: number[]) => void;
  pickMemoryFromRaycaster: (raycaster: THREE.Raycaster) => number | null;
  update: (
    elapsedSec: number,
    charPos: THREE.Vector3,
    prefersReduced: boolean,
    state: StageHState,
    getSharedTexture: (order: number) => THREE.Texture | null,
    getSharedPreviewUrl: (order: number) => string | null,
  ) => void;
  dispose: () => void;
}

interface ExhibitionFrameSlot {
  index: number;
  entry: StageDMemoryEntry;
  basePos: THREE.Vector3;
  quaternion: THREE.Quaternion;
  bobPhase: number;
  bobSpeed: number;
  textureBound: boolean;
  modalPreviewUrl: string | null;
}

const CAKE_X = 0;
const CAKE_Y = 0.68;
const CAKE_Z = -66.0;
const INTERACT_DISTANCE = 6.2;

const ATLAS_COLS = 5;
const ATLAS_ROWS = 4;
const CELL_PX = 192;

function createRoundedFrameGeometry(
  w: number,
  h: number,
  r: number,
  depth: number,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.018,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.center();
  return geo;
}

/**
 * Stage L Redesign — Cake-Centered Dreamy Birthday Memory Reveal:
 * - Birthday cake remains the central foreground focal point.
 * - All 19 memories float in a sweeping, multi-tier curved crescent BEHIND and around
 *   the cake, suspended from above by delicate blush-silk ribbons.
 * - Rounded blush-cream frames with rose-pink glowing edges & rounded photo windows.
 * - Zero upright poles, zero rectangular memorial plaques.
 */
export function buildStageHScene(
  scene: THREE.Scene,
  memories: StageDMemoryEntry[],
): StageHSceneHandle {
  const normalized = memories.slice(0, STAGE_D_MEMORY_COUNT);
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // 1. Delicate Hanging Silk Ribbons rising upward into the sky (1 draw call)
  const ribbonGeo = track(new THREE.CylinderGeometry(0.008, 0.014, 3.6, 5));
  const ribbonMat = track(
    new THREE.MeshBasicMaterial({
      color: "#f8c7d8",
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    }),
  );
  const ribbonsMesh = new THREE.InstancedMesh(
    ribbonGeo,
    ribbonMat,
    normalized.length,
  );
  ribbonsMesh.frustumCulled = false;
  root.add(ribbonsMesh);

  // 2. Rounded Blush-Cream Floating Frames (1 draw call)
  const frameGeo = track(createRoundedFrameGeometry(1.18, 1.44, 0.22, 0.04));
  const frameMat = track(
    new THREE.MeshStandardMaterial({
      color: "#fff6f2",
      emissive: "#f29ab6",
      emissiveIntensity: 0.26,
      roughness: 0.44,
      metalness: 0.04,
    }),
  );
  const framesMesh = new THREE.InstancedMesh(
    frameGeo,
    frameMat,
    normalized.length,
  );
  framesMesh.frustumCulled = false;
  root.add(framesMesh);

  // 3. Subtle Rose-Pink Glowing Edge Halo around each frame (1 draw call)
  const haloRingGeo = track(new THREE.TorusGeometry(0.68, 0.018, 8, 28));
  haloRingGeo.scale(0.92, 1.12, 0.6);
  const haloRingMat = track(
    new THREE.MeshBasicMaterial({
      color: "#ffb8d0",
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    }),
  );
  const glowRimsMesh = new THREE.InstancedMesh(
    haloRingGeo,
    haloRingMat,
    normalized.length,
  );
  glowRimsMesh.frustumCulled = false;
  root.add(glowRimsMesh);

  // 4. Single InstancedMesh + Rounded-Corner Texture Atlas for all 19 Photos (1 draw call)
  const atlasCanvas = document.createElement("canvas");
  atlasCanvas.width = ATLAS_COLS * CELL_PX;
  atlasCanvas.height = ATLAS_ROWS * CELL_PX;
  const atlasCtx = atlasCanvas.getContext("2d");
  if (atlasCtx) {
    atlasCtx.fillStyle = "#fff5f2";
    atlasCtx.fillRect(0, 0, atlasCanvas.width, atlasCanvas.height);
  }
  const atlasTexture = track(new THREE.CanvasTexture(atlasCanvas));
  atlasTexture.colorSpace = THREE.SRGBColorSpace;
  atlasTexture.minFilter = THREE.LinearFilter;
  atlasTexture.magFilter = THREE.LinearFilter;

  const photoGeo = track(new THREE.PlaneGeometry(0.98, 1.24));
  const atlasUvArray = new Float32Array(normalized.length * 4);
  for (let i = 0; i < normalized.length; i++) {
    const col = i % ATLAS_COLS;
    const row = Math.floor(i / ATLAS_COLS);
    atlasUvArray[i * 4 + 0] = col / ATLAS_COLS;
    atlasUvArray[i * 4 + 1] = 1 - (row + 1) / ATLAS_ROWS;
    atlasUvArray[i * 4 + 2] = 1 / ATLAS_COLS;
    atlasUvArray[i * 4 + 3] = 1 / ATLAS_ROWS;
  }
  photoGeo.setAttribute(
    "aAtlasUv",
    new THREE.InstancedBufferAttribute(atlasUvArray, 4),
  );

  const photoMat = track(
    new THREE.MeshBasicMaterial({
      map: atlasTexture,
      transparent: true,
      opacity: 1,
    }),
  );
  photoMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec4 aAtlasUv;\nvarying vec4 vAtlasUv;",
      )
      .replace(
        "#include <uv_vertex>",
        "#include <uv_vertex>\nvAtlasUv = aAtlasUv;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec4 vAtlasUv;",
      )
      .replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP
          vec2 localUv = vMapUv * 2.0 - 1.0;
          vec2 q = abs(localUv) - vec2(0.82, 0.84);
          float roundedDist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.16;
          if (roundedDist > 0.0) discard;
          vec2 atlasCoord = vAtlasUv.xy + vMapUv * vAtlasUv.zw;
          vec4 sampledDiffuseColor = texture2D( map, atlasCoord );
          diffuseColor *= sampledDiffuseColor;
        #endif`,
      );
  };
  photoMat.customProgramCacheKey = () => "ch13-stage-h-rounded-atlas-v2";

  const photosMesh = new THREE.InstancedMesh(
    photoGeo,
    photoMat,
    normalized.length,
  );
  photosMesh.frustumCulled = false;
  photosMesh.boundingSphere = new THREE.Sphere(
    new THREE.Vector3(CAKE_X, CAKE_Y + 2.5, CAKE_Z),
    16,
  );
  root.add(photosMesh);

  // 5. Soft Warm Fairy-Light Motes floating around the crescent arc (1 draw call)
  const moteCount = 32;
  const moteGeo = track(new THREE.SphereGeometry(0.045, 6, 5));
  const moteMat = track(
    new THREE.MeshBasicMaterial({
      color: "#fff3db",
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  );
  const motesMesh = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
  motesMesh.frustumCulled = false;
  root.add(motesMesh);

  // Shared subtle highlight ring on the ground toward the nearest reachable frame
  const highlightRingMat = track(
    new THREE.MeshBasicMaterial({
      color: "#f7a5c0",
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
    }),
  );
  const highlightRing = new THREE.Mesh(
    track(new THREE.RingGeometry(0.65, 0.8, 28)),
    highlightRingMat,
  );
  highlightRing.rotation.x = -Math.PI / 2;
  highlightRing.visible = false;
  root.add(highlightRing);

  const slots: ExhibitionFrameSlot[] = [];
  const dummy = new THREE.Object3D();
  const tempColor = new THREE.Color();
  const tempOffset = new THREE.Vector3();
  const visitedLookup = new Uint8Array(STAGE_D_MEMORY_COUNT + 1);

  // Arrange all 19 frames in an elegant curved crescent BEHIND and around the cake
  // Never in front of the cake (z > -66.0) so the cake remains the centerpiece!
  for (let i = 0; i < normalized.length; i++) {
    const entry = normalized[i];
    let radius = 4.35;
    let yOffset = 1.65;
    let tierIndex = i;
    let tierCount = 7;
    let arcSpan = Math.PI * 0.96;

    if (i >= 7 && i < 13) {
      radius = 5.95;
      yOffset = 2.55;
      tierIndex = i - 7;
      tierCount = 6;
      arcSpan = Math.PI * 1.08;
    } else if (i >= 13) {
      radius = 7.35;
      yOffset = 3.45;
      tierIndex = i - 13;
      tierCount = 6;
      arcSpan = Math.PI * 1.18;
    }

    const t = tierCount > 1 ? tierIndex / (tierCount - 1) : 0.5;
    const angle = (t - 0.5) * arcSpan; // 0 = dead behind cake (-Z), ±arcSpan/2 = sweeping sides
    const x = CAKE_X + Math.sin(angle) * radius;
    const z = CAKE_Z - Math.cos(angle) * radius;
    const waveY = Math.sin(t * Math.PI) * 0.42 + (i % 2 === 0 ? 0.14 : -0.08);
    const y = CAKE_Y + yOffset + waveY;
    const basePos = new THREE.Vector3(x, y, z);

    dummy.position.copy(basePos);
    dummy.lookAt(CAKE_X, y - 0.25, -59.5);
    const quaternion = dummy.quaternion.clone();

    slots.push({
      index: i,
      entry,
      basePos,
      quaternion,
      bobPhase: i * 0.72,
      bobSpeed: 0.9 + (i % 3) * 0.22,
      textureBound: false,
      modalPreviewUrl: entry.imageSrc,
    });
  }

  let nearestOrder: number | null = null;
  let lastHighlightedOrder: number | null = -1;

  const drawSlotIntoAtlas = (
    slotIndex: number,
    source: CanvasImageSource | undefined,
  ) => {
    if (!atlasCtx || !source) return;
    const col = slotIndex % ATLAS_COLS;
    const row = Math.floor(slotIndex / ATLAS_COLS);
    atlasCtx.drawImage(
      source,
      col * CELL_PX,
      row * CELL_PX,
      CELL_PX,
      CELL_PX,
    );
    atlasTexture.needsUpdate = true;
  };

  const update = (
    elapsedSec: number,
    charPos: THREE.Vector3,
    prefersReduced: boolean,
    state: StageHState,
    getSharedTexture: (order: number) => THREE.Texture | null,
    getSharedPreviewUrl: (order: number) => string | null,
  ) => {
    const active =
      state.phase === "transitioning" ||
      state.phase === "exploring" ||
      state.phase === "dedication";
    root.visible = active;
    if (!active) {
      nearestOrder = null;
      return;
    }

    const motionScale = prefersReduced
      ? 0.18
      : state.phase === "dedication"
        ? 0.28
        : 1;
    const tp = state.phase === "transitioning" ? state.transitionProgress : 1;

    visitedLookup.fill(0);
    for (let i = 0; i < state.visitedOrders.length; i++) {
      const ord = state.visitedOrders[i];
      if (ord >= 1 && ord <= STAGE_D_MEMORY_COUNT) {
        visitedLookup[ord] = 1;
      }
    }

    photoMat.opacity = tp;
    ribbonMat.opacity = 0.58 * tp;
    haloRingMat.opacity = 0.68 * tp;
    moteMat.opacity = 0.78 * tp;

    let bestUnvisitedOrder: number | null = null;
    let bestUnvisitedSlot: ExhibitionFrameSlot | null = null;
    let bestUnvisitedDist = INTERACT_DISTANCE;
    let bestVisitedOrder: number | null = null;
    let bestVisitedSlot: ExhibitionFrameSlot | null = null;
    let bestVisitedDist = INTERACT_DISTANCE;

    for (const slot of slots) {
      if (!slot.textureBound) {
        const sharedTex = getSharedTexture(slot.entry.order);
        if (sharedTex?.image) {
          drawSlotIntoAtlas(slot.index, sharedTex.image as CanvasImageSource);
          slot.modalPreviewUrl =
            getSharedPreviewUrl(slot.entry.order) ?? slot.entry.imageSrc;
          slot.textureBound = true;
        } else if (tp > 0.1) {
          const fallback = createNeutralMemoryArtwork(slot.entry.order);
          drawSlotIntoAtlas(
            slot.index,
            fallback.texture.image as CanvasImageSource,
          );
          slot.modalPreviewUrl = fallback.dataUrl;
          fallback.texture.dispose();
          slot.textureBound = true;
        }
      }

      const stagger = (slot.index / slots.length) * 0.4;
      const localReveal = THREE.MathUtils.clamp((tp - stagger) / 0.6, 0, 1);
      const floatDrop = (1 - localReveal) * 1.4;
      const bob =
        Math.sin(elapsedSec * slot.bobSpeed + slot.bobPhase) * 0.08 * motionScale;
      const curY = slot.basePos.y + floatDrop + bob;
      const frameScale = localReveal > 0.02 ? 0.7 + localReveal * 0.3 : 0;

      // Rounded frame
      dummy.position.set(slot.basePos.x, curY, slot.basePos.z);
      dummy.quaternion.copy(slot.quaternion);
      dummy.scale.setScalar(frameScale);
      dummy.updateMatrix();
      framesMesh.setMatrixAt(slot.index, dummy.matrix);

      // Glowing rose edge rim
      dummy.position.set(slot.basePos.x, curY, slot.basePos.z);
      dummy.quaternion.copy(slot.quaternion);
      dummy.scale.setScalar(frameScale);
      dummy.updateMatrix();
      glowRimsMesh.setMatrixAt(slot.index, dummy.matrix);

      // Photograph plane on front of rounded frame
      tempOffset.set(0, 0, 0.044 * frameScale).applyQuaternion(slot.quaternion);
      dummy.position.set(
        slot.basePos.x + tempOffset.x,
        curY + tempOffset.y,
        slot.basePos.z + tempOffset.z,
      );
      dummy.quaternion.copy(slot.quaternion);
      dummy.scale.setScalar(frameScale);
      dummy.updateMatrix();
      photosMesh.setMatrixAt(slot.index, dummy.matrix);

      // Hanging silk ribbon rising upward from top of frame
      dummy.position.set(
        slot.basePos.x,
        curY + 0.72 * frameScale + 1.8 * localReveal,
        slot.basePos.z,
      );
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, Math.max(0.01, localReveal), 1);
      dummy.updateMatrix();
      ribbonsMesh.setMatrixAt(slot.index, dummy.matrix);

      if (state.phase === "exploring") {
        const dist = Math.hypot(
          charPos.x - slot.basePos.x,
          charPos.z - slot.basePos.z,
        );
        const isVisited = visitedLookup[slot.entry.order] === 1;
        if (!isVisited && dist < bestUnvisitedDist) {
          bestUnvisitedDist = dist;
          bestUnvisitedOrder = slot.entry.order;
          bestUnvisitedSlot = slot;
        } else if (isVisited && dist < bestVisitedDist) {
          bestVisitedDist = dist;
          bestVisitedOrder = slot.entry.order;
          bestVisitedSlot = slot;
        }
      }
    }

    // Fairy-light motes drifting around the crescent
    for (let m = 0; m < moteCount; m++) {
      const a = ((m / moteCount) - 0.5) * Math.PI * 1.3;
      const r = 4.0 + (m % 5) * 0.9;
      const t = elapsedSec * 0.45 * motionScale + m * 0.8;
      dummy.position.set(
        CAKE_X + Math.sin(a) * r + Math.sin(t) * 0.2,
        CAKE_Y + 1.6 + (m % 4) * 0.75 + Math.cos(t * 1.2) * 0.22,
        CAKE_Z - Math.cos(a) * r,
      );
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar((0.7 + Math.sin(t * 2) * 0.25) * tp);
      dummy.updateMatrix();
      motesMesh.setMatrixAt(m, dummy.matrix);
    }
    motesMesh.instanceMatrix.needsUpdate = true;

    const bestOrder = bestUnvisitedOrder ?? bestVisitedOrder;
    const bestSlot = bestUnvisitedSlot ?? bestVisitedSlot;

    if (bestOrder !== lastHighlightedOrder) {
      lastHighlightedOrder = bestOrder;
      for (const slot of slots) {
        framesMesh.setColorAt(
          slot.index,
          tempColor.set(
            bestOrder === slot.entry.order ? "#ffe3ee" : "#fff6f2",
          ),
        );
      }
      if (framesMesh.instanceColor) framesMesh.instanceColor.needsUpdate = true;
    }

    framesMesh.instanceMatrix.needsUpdate = true;
    glowRimsMesh.instanceMatrix.needsUpdate = true;
    photosMesh.instanceMatrix.needsUpdate = true;
    ribbonsMesh.instanceMatrix.needsUpdate = true;

    if (bestSlot && state.phase === "exploring") {
      highlightRing.visible = true;
      highlightRing.position.set(
        THREE.MathUtils.clamp(bestSlot.basePos.x, -6.5, 6.5),
        CAKE_Y + 0.04,
        THREE.MathUtils.clamp(bestSlot.basePos.z, -71.5, -60.5),
      );
      highlightRingMat.opacity =
        0.55 + Math.sin(elapsedSec * 3.2) * 0.18 * motionScale;
    } else {
      highlightRing.visible = false;
    }

    nearestOrder = bestOrder;
  };

  const invalidatePhotoBindings = (orders?: number[]) => {
    if (orders && orders.length === 0) return;
    const target = orders ? new Set(orders) : null;
    for (const slot of slots) {
      if (target && !target.has(slot.entry.order)) continue;
      slot.textureBound = false;
      slot.modalPreviewUrl = slot.entry.imageSrc;
    }
  };

  const pickMemoryFromRaycaster = (raycaster: THREE.Raycaster): number | null => {
    if (!root.visible) return null;
    const hits = raycaster.intersectObject(photosMesh, false);
    for (const hit of hits) {
      if (
        typeof hit.instanceId === "number" &&
        hit.instanceId >= 0 &&
        hit.instanceId < slots.length
      ) {
        return slots[hit.instanceId].entry.order;
      }
    }
    return null;
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
    scene.remove(root);
  };

  return {
    exhibitionCenter: new THREE.Vector3(CAKE_X, CAKE_Y, CAKE_Z),
    getNearestExhibitionOrder: () => nearestOrder,
    getModalPreviewUrl: (order: number) =>
      slots.find((s) => s.entry.order === order)?.modalPreviewUrl ?? null,
    getMemoryEntry: (order: number) =>
      slots.find((s) => s.entry.order === order)?.entry ?? null,
    invalidatePhotoBindings,
    pickMemoryFromRaycaster,
    update,
    dispose,
  };
}
