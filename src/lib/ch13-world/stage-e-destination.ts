import * as THREE from "three";
import {
  STAGE_F_CANDLE_COUNT,
  type StageFCandleState,
} from "@/lib/ch13-world/stage-f-candles";
import type { StageGWishState } from "@/lib/ch13-world/stage-g-wish";
import type { QualityTierConfig } from "@/lib/ch13-world/types";

export interface StageEDestinationHandle {
  cakeCenter: THREE.Vector3;
  isInsideDestination: (pos: THREE.Vector3) => boolean;
  clampDestinationPosition: (pos: THREE.Vector3, unlocked: boolean) => boolean;
  pickCandleFromRaycaster: (raycaster: THREE.Raycaster) => number | null;
  update: (
    elapsedSec: number,
    curtainOpen: number,
    unlocked: boolean,
    prefersReduced: boolean,
    charZ?: number,
    candleState?: StageFCandleState,
    wishState?: StageGWishState,
    exhibitionFade?: number,
  ) => void;
  dispose: () => void;
}

const DEST_CENTER_Z = -65.5;
const DEST_ISLAND_RADIUS = 9.2;
const DEST_WALK_RADIUS = 8.15;
const CAKE_KEEPOUT_RADIUS = 2.35;

/**
 * Builds the Stage E Grand Floating Birthday Island, Light Curtain,
 * and multi-tier blush-pink & warm-cream centerpiece Birthday Cake.
 */
export function buildStageEDestination(
  scene: THREE.Scene,
  tier: QualityTierConfig,
): StageEDestinationHandle {
  const root = new THREE.Group();
  scene.add(root);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // 1. Wide seamless approach bridge connecting Stage D destination (z=-55) to Cake Island (z=-65.5)
  const bridgeMat = track(
    new THREE.MeshStandardMaterial({
      color: "#fff7f2",
      emissive: "#f4b9cb",
      emissiveIntensity: 0.16,
      roughness: 0.8,
    }),
  );
  const bridgeGeo = track(new THREE.BoxGeometry(5.2, 0.24, 9.5));
  const bridgeMesh = new THREE.Mesh(bridgeGeo, bridgeMat);
  bridgeMesh.position.set(0, 0.62, -59.5);
  bridgeMesh.receiveShadow = tier.shadowsEnabled;
  root.add(bridgeMesh);

  // Subtle rounded petal-carpet border softening the bridge-to-island transition (1 draw call)
  const bridgePetalGeo = track(new THREE.SphereGeometry(0.18, 6, 4));
  bridgePetalGeo.scale(1.2, 0.28, 1.4);
  const bridgePetalMat = track(
    new THREE.MeshStandardMaterial({
      color: "#f8c4d4",
      emissive: "#e88da8",
      emissiveIntensity: 0.14,
      roughness: 0.65,
    }),
  );
  const bridgePetals = new THREE.InstancedMesh(bridgePetalGeo, bridgePetalMat, 20);
  const bDummy = new THREE.Object3D();
  for (let i = 0; i < 20; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2);
    bDummy.position.set(side * (2.38 + (row % 2) * 0.14), 0.74, -55.3 - row * 0.85);
    bDummy.rotation.set(0, i * 0.7, 0);
    bDummy.scale.setScalar(0.85 + (row % 3) * 0.15);
    bDummy.updateMatrix();
    bridgePetals.setMatrixAt(i, bDummy.matrix);
  }
  bridgePetals.instanceMatrix.needsUpdate = true;
  root.add(bridgePetals);

  // 2. Grand Floating Birthday Island
  const islandGroup = new THREE.Group();
  islandGroup.position.set(0, 0.68, DEST_CENTER_Z);
  root.add(islandGroup);

  const islandTop = new THREE.Mesh(
    track(new THREE.CylinderGeometry(DEST_ISLAND_RADIUS, 8.4, 0.88, 40)),
    track(
      new THREE.MeshStandardMaterial({
        color: "#f4d2dc",
        roughness: 0.88,
        metalness: 0.02,
      }),
    ),
  );
  islandTop.position.y = -0.44;
  islandTop.receiveShadow = tier.shadowsEnabled;
  islandGroup.add(islandTop);

  // Rounded sculpted island underside (avoids harsh angular cone)
  const underPts = [
    new THREE.Vector2(8.4, 0),
    new THREE.Vector2(7.6, -1.2),
    new THREE.Vector2(5.8, -2.9),
    new THREE.Vector2(3.1, -4.4),
    new THREE.Vector2(0.0, -5.2),
  ];
  const islandUnder = new THREE.Mesh(
    track(new THREE.LatheGeometry(underPts, 28)),
    track(
      new THREE.MeshStandardMaterial({
        color: "#dcaab9",
        emissive: "#d198aa",
        emissiveIntensity: 0.16,
        roughness: 0.9,
      }),
    ),
  );
  islandUnder.position.y = -0.82;
  islandGroup.add(islandUnder);

  const islandRim = new THREE.Mesh(
    track(new THREE.RingGeometry(DEST_ISLAND_RADIUS - 0.15, DEST_ISLAND_RADIUS + 0.45, 48)),
    track(
      new THREE.MeshBasicMaterial({
        color: "#fff4ef",
        transparent: true,
        opacity: 0.52,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    ),
  );
  islandRim.rotation.x = -Math.PI / 2;
  islandRim.position.y = 0.02;
  islandGroup.add(islandRim);

  // Instanced botanical blossoms around birthday island perimeter + foreground path framing (1 draw call)
  const rimFlowerCount = 44;
  const rimFlowerGeo = track(new THREE.SphereGeometry(0.18, 6, 4));
  rimFlowerGeo.scale(1.15, 0.5, 1.15);
  const rimFlowerMat = track(
    new THREE.MeshStandardMaterial({
      color: "#f8b8cb",
      emissive: "#e37698",
      emissiveIntensity: 0.2,
      roughness: 0.55,
    }),
  );
  const rimFlowers = new THREE.InstancedMesh(
    rimFlowerGeo,
    rimFlowerMat,
    rimFlowerCount,
  );
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    if (Math.abs(Math.sin(a)) < 0.35 && Math.cos(a) > 0) continue; // Keep bridge entry clear
    const r = 7.7 + (i % 3) * 0.35;
    dummy.position.set(Math.sin(a) * r, 0.1, Math.cos(a) * r);
    dummy.rotation.set(0, a, 0);
    dummy.scale.setScalar(0.85 + (i % 3) * 0.2);
    dummy.updateMatrix();
    rimFlowers.setMatrixAt(i, dummy.matrix);
  }
  // 12 foreground garden-edge blossoms flanking the route toward the cake (keeps central route unobstructed)
  for (let j = 0; j < 12; j++) {
    const side = j % 2 === 0 ? -1 : 1;
    const row = Math.floor(j / 2);
    const x = side * (2.65 + (row % 2) * 0.65);
    const z = 5.4 - row * 1.15;
    dummy.position.set(x, 0.1, z);
    dummy.rotation.set(0, j * 0.9, 0);
    dummy.scale.setScalar(0.82 + (j % 3) * 0.16);
    dummy.updateMatrix();
    rimFlowers.setMatrixAt(32 + j, dummy.matrix);
  }
  rimFlowers.instanceMatrix.needsUpdate = true;
  islandGroup.add(rimFlowers);

  // 3. Centerpiece Multi-Tier Birthday Cake (Blush Pink, Dusty Rose, Soft Peach & Warm Cream)
  const cakeGroup = new THREE.Group();
  cakeGroup.position.set(0, 0, -0.5);
  cakeGroup.scale.setScalar(1.18);
  islandGroup.add(cakeGroup);

  const creamMat = track(
    new THREE.MeshStandardMaterial({
      color: "#fff8f3",
      roughness: 0.58,
      metalness: 0.03,
      emissive: "#f7d4c8",
      emissiveIntensity: 0.08,
    }),
  );
  const blushMat = track(
    new THREE.MeshStandardMaterial({
      color: "#f6bfd0",
      roughness: 0.62,
      metalness: 0.03,
      emissive: "#e88da8",
      emissiveIntensity: 0.1,
    }),
  );
  const peachIcingMat = track(
    new THREE.MeshStandardMaterial({
      color: "#fbd4c2",
      roughness: 0.45,
      metalness: 0.05,
      emissive: "#f2a990",
      emissiveIntensity: 0.14,
    }),
  );
  const roseAccentMat = track(
    new THREE.MeshStandardMaterial({
      color: "#df7d9c",
      roughness: 0.5,
      emissive: "#c95b7f",
      emissiveIntensity: 0.18,
    }),
  );

  // Sculpted cake pedestal
  const pedProfile = [
    new THREE.Vector2(1.25, 0.0),
    new THREE.Vector2(1.18, 0.12),
    new THREE.Vector2(0.45, 0.28),
    new THREE.Vector2(0.38, 0.52),
    new THREE.Vector2(1.78, 0.66),
    new THREE.Vector2(1.85, 0.78),
    new THREE.Vector2(0.0, 0.78),
  ];
  const pedestal = new THREE.Mesh(
    track(new THREE.LatheGeometry(pedProfile, 32)),
    creamMat,
  );
  pedestal.castShadow = tier.shadowsEnabled;
  pedestal.receiveShadow = tier.shadowsEnabled;
  cakeGroup.add(pedestal);

  // Tier 1 (Bottom)
  const tier1 = new THREE.Mesh(
    track(new THREE.CylinderGeometry(1.55, 1.6, 0.85, 32)),
    blushMat,
  );
  tier1.position.y = 1.2;
  tier1.castShadow = tier.shadowsEnabled;
  cakeGroup.add(tier1);

  const piping1 = new THREE.Mesh(
    track(new THREE.TorusGeometry(1.56, 0.06, 8, 36)),
    creamMat,
  );
  piping1.rotation.x = Math.PI / 2;
  piping1.position.y = 0.82;
  cakeGroup.add(piping1);

  // Tier 2 (Middle)
  const tier2 = new THREE.Mesh(
    track(new THREE.CylinderGeometry(1.12, 1.16, 0.78, 28)),
    creamMat,
  );
  tier2.position.y = 2.0;
  tier2.castShadow = tier.shadowsEnabled;
  cakeGroup.add(tier2);

  const piping2 = new THREE.Mesh(
    track(new THREE.TorusGeometry(1.13, 0.055, 8, 32)),
    peachIcingMat,
  );
  piping2.rotation.x = Math.PI / 2;
  piping2.position.y = 1.64;
  cakeGroup.add(piping2);

  // Tier 3 (Top)
  const tier3 = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.74, 0.77, 0.68, 24)),
    blushMat,
  );
  tier3.position.y = 2.72;
  tier3.castShadow = tier.shadowsEnabled;
  cakeGroup.add(tier3);

  const piping3 = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.75, 0.05, 8, 28)),
    creamMat,
  );
  piping3.rotation.x = Math.PI / 2;
  piping3.position.y = 2.4;
  cakeGroup.add(piping3);

  // Instanced floral rosettes around cake tiers (1 draw call)
  const rosetteGeo = track(new THREE.SphereGeometry(0.085, 6, 5));
  const rosettes = new THREE.InstancedMesh(rosetteGeo, roseAccentMat, 26);
  let rIdx = 0;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 1.54, 1.58, Math.sin(a) * 1.54);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    rosettes.setMatrixAt(rIdx++, dummy.matrix);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 1.12, 2.36, Math.sin(a) * 1.12);
    dummy.scale.setScalar(0.85);
    dummy.updateMatrix();
    rosettes.setMatrixAt(rIdx++, dummy.matrix);
  }
  rosettes.instanceMatrix.needsUpdate = true;
  cakeGroup.add(rosettes);

  // Scalloped cream/peach icing drip beads around Tier 1 & Tier 2 rims (1 instanced draw call)
  const dripGeo = track(new THREE.SphereGeometry(0.065, 6, 5));
  dripGeo.scale(0.85, 1.45, 0.85);
  const drips = new THREE.InstancedMesh(dripGeo, peachIcingMat, 30);
  let dIdx = 0;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    dummy.position.set(
      Math.cos(a) * 1.56,
      1.54 - (i % 2) * 0.06,
      Math.sin(a) * 1.56,
    );
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    drips.setMatrixAt(dIdx++, dummy.matrix);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.15;
    dummy.position.set(
      Math.cos(a) * 1.13,
      2.32 - (i % 2) * 0.05,
      Math.sin(a) * 1.13,
    );
    dummy.scale.setScalar(0.85);
    dummy.updateMatrix();
    drips.setMatrixAt(dIdx++, dummy.matrix);
  }
  drips.instanceMatrix.needsUpdate = true;
  cakeGroup.add(drips);

  // 19 interactive candles on top/middle tiers (tall & distinguishable)
  const taperGeo = track(new THREE.CylinderGeometry(0.026, 0.03, 0.44, 8));
  const tapers = new THREE.InstancedMesh(taperGeo, creamMat, STAGE_F_CANDLE_COUNT);

  const wickGeo = track(new THREE.CylinderGeometry(0.005, 0.006, 0.055, 6));
  const wickMat = track(new THREE.MeshBasicMaterial({ color: "#ffffff" }));
  const wicks = new THREE.InstancedMesh(wickGeo, wickMat, STAGE_F_CANDLE_COUNT);

  const sparkGeo = track(new THREE.SphereGeometry(0.032, 6, 5));
  const sparkMat = track(
    new THREE.MeshBasicMaterial({
      color: "#fff3cc",
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    }),
  );
  const sparks = new THREE.InstancedMesh(sparkGeo, sparkMat, STAGE_F_CANDLE_COUNT);

  const flameGeo = track(new THREE.SphereGeometry(0.042, 8, 8));
  flameGeo.scale(0.65, 1.85, 0.65);
  const flameMat = track(
    new THREE.MeshBasicMaterial({
      color: "#ffffff",
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    }),
  );
  const flames = new THREE.InstancedMesh(flameGeo, flameMat, STAGE_F_CANDLE_COUNT);

  const smokeGeo = track(new THREE.SphereGeometry(0.036, 6, 5));
  const smokeMat = track(
    new THREE.MeshBasicMaterial({
      color: "#f5e6ea",
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  );
  const smokeWisps = new THREE.InstancedMesh(
    smokeGeo,
    smokeMat,
    STAGE_F_CANDLE_COUNT,
  );

  // Invisible generous hit targets (0 draw calls because material.visible = false)
  const hitGeo = track(new THREE.CylinderGeometry(0.14, 0.14, 0.68, 6));
  const hitMat = track(new THREE.MeshBasicMaterial({ visible: false }));
  const candleHitTargets = new THREE.InstancedMesh(
    hitGeo,
    hitMat,
    STAGE_F_CANDLE_COUNT,
  );

  const candlePositions: Array<{ x: number; y: number; z: number }> = [];
  const tempColor = new THREE.Color();

  for (let i = 0; i < STAGE_F_CANDLE_COUNT; i++) {
    const outer = i < 12;
    const count = outer ? 12 : 7;
    const idx = outer ? i : i - 12;
    const a = (idx / count) * Math.PI * 2;
    const r = outer ? 0.57 : 0.28;
    const cx = Math.cos(a) * r;
    const cz = Math.sin(a) * r;
    candlePositions.push({ x: cx, y: 3.27, z: cz });

    dummy.position.set(cx, 3.27, cz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    tapers.setMatrixAt(i, dummy.matrix);

    dummy.position.set(cx, 3.515, cz);
    dummy.updateMatrix();
    wicks.setMatrixAt(i, dummy.matrix);
    wicks.setColorAt(i, tempColor.set("#6b4a52"));

    dummy.position.set(cx, 3.38, cz);
    dummy.updateMatrix();
    candleHitTargets.setMatrixAt(i, dummy.matrix);

    dummy.position.set(cx, 3.56, cz);
    dummy.scale.setScalar(0);
    dummy.updateMatrix();
    sparks.setMatrixAt(i, dummy.matrix);
    flames.setMatrixAt(i, dummy.matrix);
    smokeWisps.setMatrixAt(i, dummy.matrix);
    flames.setColorAt(i, tempColor.set(i % 2 === 0 ? "#ffeaa8" : "#ffd099"));
  }
  tapers.instanceMatrix.needsUpdate = true;
  wicks.instanceMatrix.needsUpdate = true;
  if (wicks.instanceColor) wicks.instanceColor.needsUpdate = true;
  candleHitTargets.instanceMatrix.needsUpdate = true;
  sparks.instanceMatrix.needsUpdate = true;
  flames.instanceMatrix.needsUpdate = true;
  smokeWisps.instanceMatrix.needsUpdate = true;
  if (flames.instanceColor) flames.instanceColor.needsUpdate = true;
  cakeGroup.add(tapers);
  cakeGroup.add(wicks);
  cakeGroup.add(sparks);
  cakeGroup.add(flames);
  cakeGroup.add(smokeWisps);
  cakeGroup.add(candleHitTargets);

  // Warm centerpiece light & subtle backdrop halo
  const cakeLight = new THREE.PointLight("#ffe6d0", 0.5, 16, 1.6);
  cakeLight.position.set(0, 4.2, 0);
  cakeGroup.add(cakeLight);

  const cakeHalo = new THREE.Mesh(
    track(new THREE.SphereGeometry(2.1, 16, 12)),
    track(
      new THREE.MeshBasicMaterial({
        color: "#ffece0",
        transparent: true,
        opacity: 0.06,
        depthWrite: false,
      }),
    ),
  );
  cakeHalo.position.set(0, 2.3, -0.4);
  cakeGroup.add(cakeHalo);

  // 4. Twin Luminous Light Curtain Wings (at z = -55.2)
  const curtainGeo = track(new THREE.PlaneGeometry(7.2, 8.5));
  const makeCurtainMat = () =>
    track(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uOpacity: { value: 0.72 },
          uTime: { value: 0 },
          uColorTop: { value: new THREE.Color("#fff7f0") },
          uColorBot: { value: new THREE.Color("#f7bfd1") },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uOpacity;
          uniform float uTime;
          uniform vec3 uColorTop;
          uniform vec3 uColorBot;
          varying vec2 vUv;
          void main() {
            float edge = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
            float vert = smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
            float silk = 0.88 + 0.12 * sin(vUv.x * 16.0 + uTime * 1.4 + vUv.y * 4.0);
            vec3 col = mix(uColorBot, uColorTop, vUv.y) * silk;
            gl_FragColor = vec4(col, edge * vert * uOpacity);
          }
        `,
      }),
    );

  const leftCurtainMat = makeCurtainMat();
  const rightCurtainMat = makeCurtainMat();
  const leftCurtain = new THREE.Mesh(curtainGeo, leftCurtainMat);
  const rightCurtain = new THREE.Mesh(curtainGeo, rightCurtainMat);
  leftCurtain.position.set(-1.6, 3.8, -55.2);
  rightCurtain.position.set(1.6, 3.8, -55.2);
  root.add(leftCurtain);
  root.add(rightCurtain);

  const cakeWorldCenter = new THREE.Vector3(0, 0.68, DEST_CENTER_Z - 0.5);

  const isInsideDestination = (pos: THREE.Vector3) => {
    const dist = Math.hypot(pos.x, pos.z - DEST_CENTER_Z);
    return pos.z <= -54.5 && dist <= DEST_ISLAND_RADIUS;
  };

  const clampDestinationPosition = (
    pos: THREE.Vector3,
    unlocked: boolean,
  ): boolean => {
    if (pos.z > -54.5) return false;
    if (!unlocked) {
      pos.z = -54.5;
      pos.x = THREE.MathUtils.clamp(pos.x, -2.6, 2.6);
      pos.y = 0.74;
      return true;
    }

    // On bridge between -54.5 and -57.2
    if (pos.z > -57.2) {
      pos.x = THREE.MathUtils.clamp(pos.x, -2.6, 2.6);
      pos.y = 0.74;
      return true;
    }

    // On Grand Birthday Island
    const dx = pos.x;
    const dz = pos.z - DEST_CENTER_Z;
    const dist = Math.hypot(dx, dz);
    if (dist > DEST_WALK_RADIUS) {
      const s = DEST_WALK_RADIUS / dist;
      pos.x = dx * s;
      pos.z = DEST_CENTER_Z + dz * s;
    }

    // Keepout around cake pedestal
    const cdx = pos.x;
    const cdz = pos.z - (DEST_CENTER_Z - 0.5);
    const cakeDist = Math.hypot(cdx, cdz);
    if (cakeDist < CAKE_KEEPOUT_RADIUS) {
      const s = cakeDist > 0.001 ? CAKE_KEEPOUT_RADIUS / cakeDist : 1;
      pos.x = (cakeDist > 0.001 ? cdx : 0) * s;
      pos.z = DEST_CENTER_Z - 0.5 + (cakeDist > 0.001 ? cdz : 1) * s;
    }

    pos.y = 0.68;
    return true;
  };

  const pickCandleFromRaycaster = (raycaster: THREE.Raycaster): number | null => {
    if (!tapers.visible) return null;
    const hits = raycaster.intersectObject(candleHitTargets, false);
    for (const hit of hits) {
      if (
        typeof hit.instanceId === "number" &&
        hit.instanceId >= 0 &&
        hit.instanceId < STAGE_F_CANDLE_COUNT
      ) {
        return hit.instanceId;
      }
    }
    return null;
  };

  const update = (
    elapsedSec: number,
    curtainOpen: number,
    unlocked: boolean,
    prefersReduced: boolean,
    charZ = 0,
    candleState?: StageFCandleState,
    wishState?: StageGWishState,
    exhibitionFade = 0,
  ) => {
    const motionScale = prefersReduced ? 0.2 : 1;
    islandGroup.position.y =
      0.68 + Math.sin(elapsedSec * 0.65) * 0.08 * motionScale;

    // Cull Stage E island & cake details when far away behind the curtain at start/mid-journey.
    // In Stage L, the birthday cake stays visible as the centerpiece of Stage H!
    const showFineDetail = unlocked || charZ <= -32;
    const showCake = showFineDetail;
    bridgeMesh.visible = showFineDetail;
    bridgePetals.visible = showFineDetail;
    islandTop.visible = showFineDetail;
    islandUnder.visible = showFineDetail;
    islandRim.visible = showFineDetail;
    pedestal.visible = showCake;
    tier1.visible = showCake;
    tier2.visible = showCake;
    tier3.visible = showCake;
    cakeHalo.visible = showCake;
    rimFlowers.visible = showFineDetail;
    piping1.visible = showCake;
    piping2.visible = showCake;
    piping3.visible = showCake;
    rosettes.visible = showCake;
    drips.visible = showCake;
    tapers.visible = showCake;
    wicks.visible = showCake;
    sparks.visible = showCake;
    flames.visible = showCake;
    smokeWisps.visible = showCake;
    cakeGroup.position.y = 0;

    if (showFineDetail && candleState) {
      for (let i = 0; i < STAGE_F_CANDLE_COUNT; i++) {
        const slot = candleState.candles[i];
        const wishSlot = wishState?.candles[i];
        const pos = candlePositions[i];
        const p = slot ? slot.progress : 0;
        const bp = wishSlot ? wishSlot.blowProgress : 0;
        const wickLit = p > 0 && bp < 0.42;

        wicks.setColorAt(
          i,
          tempColor.set(
            wickLit ? "#ffd996" : bp >= 0.42 ? "#4a3038" : "#6b4a52",
          ),
        );

        const sparkScale =
          p > 0 && p < 0.55 && bp === 0
            ? Math.sin((p / 0.55) * Math.PI) * 1.15
            : 0;
        dummy.position.set(pos.x, pos.y + 0.26, pos.z);
        dummy.rotation.set(0, elapsedSec * 2.5 + i, 0);
        dummy.scale.setScalar(sparkScale);
        dummy.updateMatrix();
        sparks.setMatrixAt(i, dummy.matrix);

        const grow = THREE.MathUtils.clamp((p - 0.25) / 0.75, 0, 1);
        const blowShrink = 1 - THREE.MathUtils.clamp(bp / 0.42, 0, 1);
        const flameScale = grow * blowShrink;
        const flicker =
          flameScale > 0.05 && !prefersReduced
            ? 0.92 + Math.sin(elapsedSec * 7.2 + i * 1.7) * 0.09
            : 1;
        const sway =
          flameScale > 0.05 && !prefersReduced
            ? Math.sin(elapsedSec * 4.1 + i * 1.3) * 0.08
            : 0;
        const bend =
          bp > 0 && bp < 0.42 && wishSlot
            ? (bp / 0.42) * 0.55 * wishSlot.driftSign
            : 0;
        dummy.position.set(pos.x, pos.y + 0.295 + 0.02 * flameScale, pos.z);
        dummy.rotation.set(sway * 0.5, 0, sway + bend);
        dummy.scale.set(
          flameScale * flicker,
          flameScale * (0.95 + (flicker - 1) * 1.4),
          flameScale * flicker,
        );
        dummy.updateMatrix();
        flames.setMatrixAt(i, dummy.matrix);

        // Delicate rising & fading smoke wisp during blowout
        const smokeActive = bp > 0.2 && bp < 1;
        const smokeT = smokeActive ? (bp - 0.2) / 0.8 : 0;
        const smokeScale = smokeActive
          ? Math.sin(smokeT * Math.PI) * (0.8 + (i % 3) * 0.2)
          : 0;
        const driftX =
          smokeActive && wishSlot
            ? Math.sin(smokeT * 4.2 + wishSlot.driftPhase) *
              0.045 *
              wishSlot.driftSign
            : 0;
        dummy.position.set(
          pos.x + driftX,
          pos.y + 0.28 + smokeT * 0.38,
          pos.z + driftX * 0.5,
        );
        dummy.rotation.set(0, smokeT * 2.0, 0);
        dummy.scale.set(smokeScale * 0.85, smokeScale * 1.35, smokeScale * 0.85);
        dummy.updateMatrix();
        smokeWisps.setMatrixAt(i, dummy.matrix);
      }
      if (wicks.instanceColor) wicks.instanceColor.needsUpdate = true;
      sparks.instanceMatrix.needsUpdate = true;
      flames.instanceMatrix.needsUpdate = true;
      smokeWisps.instanceMatrix.needsUpdate = true;
    }

    // Light curtain parting & fade
    const curtainVisible = curtainOpen < 0.98;
    leftCurtain.visible = curtainVisible;
    rightCurtain.visible = curtainVisible;
    if (curtainVisible) {
      const slide = 4.0 + curtainOpen * 4.0;
      leftCurtain.position.x = -slide;
      rightCurtain.position.x = slide;
      const op = (1 - curtainOpen) * 0.75;
      leftCurtainMat.uniforms.uOpacity.value = op;
      rightCurtainMat.uniforms.uOpacity.value = op;
      leftCurtainMat.uniforms.uTime.value = elapsedSec * motionScale;
      rightCurtainMat.uniforms.uTime.value = elapsedSec * motionScale;
    }

    // Shared cake warm PointLight intensifies with lit candles and softens gently as they are blown out
    const activeLitCount = Math.max(
      0,
      (candleState?.litCount ?? 0) - (wishState?.extinguishedCount ?? 0),
    );
    const litRatio = activeLitCount / STAGE_F_CANDLE_COUNT;
    cakeLight.intensity = unlocked
      ? Math.max(
          exhibitionFade > 0.1 ? 1.65 : 0.95,
          (0.95 +
            curtainOpen * 0.85 +
            litRatio * 2.4 +
            Math.sin(elapsedSec * 1.4) * 0.12 * motionScale),
        )
      : 0.45;
    (cakeHalo.material as THREE.MeshBasicMaterial).opacity = unlocked
      ? 0.04 + litRatio * 0.08 + Math.sin(elapsedSec * 1.5) * 0.02 * motionScale
      : 0.03;
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
    scene.remove(root);
  };

  return {
    cakeCenter: cakeWorldCenter,
    isInsideDestination,
    clampDestinationPosition,
    pickCandleFromRaycaster,
    update,
    dispose,
  };
}
