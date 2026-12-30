import * as THREE from "three";
import type { QualityTierConfig } from "@/lib/ch13-world/types";

export interface StageBEnvironmentHandle {
  update: (
    elapsedSec: number,
    dt: number,
    camera: THREE.Camera,
    nightBlend?: number,
  ) => void;
  dispose: () => void;
}

function createSoftCloudTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 256, 128);
    const puffs = [
      { x: 74, y: 74, r: 46, a: 0.45 },
      { x: 128, y: 56, r: 56, a: 0.6 },
      { x: 182, y: 74, r: 44, a: 0.42 },
      { x: 104, y: 84, r: 40, a: 0.35 },
      { x: 154, y: 84, r: 38, a: 0.34 },
    ];
    for (const p of puffs) {
      const grad = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r);
      grad.addColorStop(0, `rgba(255, 250, 246, ${p.a})`);
      grad.addColorStop(0.55, `rgba(252, 222, 228, ${p.a * 0.5})`);
      grad.addColorStop(1, "rgba(252, 222, 228, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft organic rose-petal alpha texture so petals never look like flat squares.
 */
function createPetalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 64, 64);
    const grad = ctx.createRadialGradient(32, 30, 4, 32, 32, 28);
    grad.addColorStop(0, "rgba(255, 232, 240, 0.95)");
    grad.addColorStop(0.6, "rgba(248, 192, 212, 0.8)");
    grad.addColorStop(1, "rgba(248, 192, 212, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(32, 32, 16, 26, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkyDome(): { mesh: THREE.Mesh; material: THREE.ShaderMaterial } {
  const geometry = new THREE.SphereGeometry(155, 28, 18);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color("#fff7ef") },
      uUpper: { value: new THREE.Color("#fde3e8") },
      uHorizon: { value: new THREE.Color("#f5c2d1") },
      uPeachGlow: { value: new THREE.Color("#fce0cc") },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uUpper;
      uniform vec3 uHorizon;
      uniform vec3 uPeachGlow;
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uHorizon, uUpper, smoothstep(0.32, 0.62, h));
        col = mix(col, uZenith, smoothstep(0.62, 0.94, h));
        float sunFocus = pow(max(0.0, dot(dir, normalize(vec3(0.0, 0.14, -1.0)))), 3.0);
        float horizonBand = pow(max(0.0, 1.0 - abs(dir.y - 0.04) * 4.5), 2.0);
        float upperMist = pow(max(0.0, 1.0 - abs(dir.y - 0.22) * 3.2), 2.0);
        float shimmer = 0.92 + 0.08 * sin(dir.x * 5.0 + uTime * 0.12);
        col = mix(col, uPeachGlow, clamp(horizonBand * 0.48 + sunFocus * 0.36 + upperMist * 0.16, 0.0, 0.74) * shimmer);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geometry, material);
  return { mesh, material };
}

/**
 * Builds a rounded, softly sculpted floating island underside (avoids harsh dark cones).
 */
function createRoundedIslandUndersideGeo(
  topRadius: number,
  depth: number,
  segments = 24,
): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(topRadius, 0),
    new THREE.Vector2(topRadius * 0.92, -depth * 0.22),
    new THREE.Vector2(topRadius * 0.7, -depth * 0.54),
    new THREE.Vector2(topRadius * 0.38, -depth * 0.84),
    new THREE.Vector2(0.0, -depth),
  ];
  return new THREE.LatheGeometry(pts, segments);
}

/**
 * Visual Refinement Pass 2 — World Awakening & Sky:
 * - Atmospheric 4-stop blush/peach/cream sky dome with horizon sun glow
 * - Rounded, soft-shaded distant islands with trailing luminous streams (consolidated instancing)
 * - Single InstancedMesh for all 24 layered clouds (saves 15 draw calls)
 * - Organic feathered rose petals (no square debris), kept clear of character head/UI
 * - Varied-trajectory butterflies, multi-petal blossoms & sage leaves
 */
export function buildStageBEnvironment(
  scene: THREE.Scene,
  tier: QualityTierConfig,
  prefersReduced: boolean,
): StageBEnvironmentHandle {
  scene.fog = new THREE.FogExp2("#f8d6df", 0.0048);

  const root = new THREE.Group();
  scene.add(root);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // 1. Dream sky dome
  const sky = createSkyDome();
  track(sky.mesh.geometry);
  track(sky.material);
  root.add(sky.mesh);

  // 2. Soft atmospheric lighting
  const hemi = new THREE.HemisphereLight("#fffaf5", "#dda9ba", 1.18);
  root.add(hemi);

  const keyLight = new THREE.DirectionalLight("#fff1e5", 1.45);
  keyLight.position.set(10, 16, 10);
  if (tier.shadowsEnabled) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(tier.shadowMapSize, tier.shadowMapSize);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 42;
    keyLight.shadow.camera.left = -9;
    keyLight.shadow.camera.right = 9;
    keyLight.shadow.camera.top = 9;
    keyLight.shadow.camera.bottom = -9;
  }
  root.add(keyLight);

  const rimLight = new THREE.DirectionalLight("#f7b6ca", 0.72);
  rimLight.position.set(-10, 6, -12);
  root.add(rimLight);

  // 3. Distant floating islands with rounded soft undersides + luminous streams (3 draw calls)
  const distantIslandData = [
    { x: -30, y: 3.6, z: -26, sx: 5.2, sy: 1.0, sz: 4.5, stream: true, spire: true },
    { x: 32, y: 5.2, z: -34, sx: 6.0, sy: 1.1, sz: 5.0, stream: true, spire: true },
    { x: -36, y: 6.8, z: -56, sx: 6.8, sy: 1.2, sz: 5.8, stream: true, spire: true },
    { x: 34, y: 4.2, z: -64, sx: 4.8, sy: 1.0, sz: 4.2, stream: true, spire: false },
    { x: -22, y: 8.0, z: -92, sx: 7.4, sy: 1.3, sz: 6.4, stream: true, spire: true },
    { x: 26, y: 7.5, z: -96, sx: 6.4, sy: 1.1, sz: 5.5, stream: false, spire: true },
  ];
  const distTopGeo = track(new THREE.CylinderGeometry(1, 0.94, 0.34, 16));
  const distTopMat = track(
    new THREE.MeshStandardMaterial({
      color: "#f9dce5",
      emissive: "#f4c2d1",
      emissiveIntensity: 0.28,
      roughness: 0.88,
    }),
  );
  const distTops = new THREE.InstancedMesh(
    distTopGeo,
    distTopMat,
    distantIslandData.length,
  );

  const distUnderGeo = track(createRoundedIslandUndersideGeo(0.94, 1.45, 14));
  const distUnderMat = track(
    new THREE.MeshStandardMaterial({
      color: "#e6b8c7",
      emissive: "#dfb0c0",
      emissiveIntensity: 0.22,
      roughness: 0.9,
    }),
  );
  const distUnders = new THREE.InstancedMesh(
    distUnderGeo,
    distUnderMat,
    distantIslandData.length,
  );

  const streamGeo = track(new THREE.PlaneGeometry(0.68, 9.2));
  const streamMat = track(
    new THREE.MeshBasicMaterial({
      color: "#fff8f3",
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const streams = new THREE.InstancedMesh(streamGeo, streamMat, 5);
  const spireGeo = track(new THREE.ConeGeometry(0.42, 2.2, 7));
  const spireMat = track(
    new THREE.MeshStandardMaterial({
      color: "#f5d4df",
      emissive: "#efc0cf",
      emissiveIntensity: 0.22,
      roughness: 0.85,
    }),
  );
  const distantSpires = new THREE.InstancedMesh(spireGeo, spireMat, 5);
  const dummy = new THREE.Object3D();
  let streamIdx = 0;
  let spireIdx = 0;

  for (let i = 0; i < distantIslandData.length; i++) {
    const d = distantIslandData[i];
    dummy.position.set(d.x, d.y, d.z);
    dummy.rotation.set(0, i * 0.8, 0);
    dummy.scale.set(d.sx, d.sy, d.sz);
    dummy.updateMatrix();
    distTops.setMatrixAt(i, dummy.matrix);

    dummy.position.set(d.x, d.y - 0.14 * d.sy, d.z);
    dummy.rotation.set(0, i * 0.8, 0);
    dummy.scale.set(d.sx, d.sy, d.sz);
    dummy.updateMatrix();
    distUnders.setMatrixAt(i, dummy.matrix);

    if (d.stream && streamIdx < 5) {
      dummy.position.set(d.x, d.y - 4.7, d.z + d.sz * 0.42);
      dummy.rotation.set(0, -d.x * 0.02, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      streams.setMatrixAt(streamIdx++, dummy.matrix);
    }

    if (d.spire && spireIdx < 5) {
      dummy.position.set(d.x - d.sx * 0.18, d.y + 1.05, d.z);
      dummy.rotation.set(0, i * 0.5, 0);
      dummy.scale.set(1.1, 1.0 + (i % 2) * 0.35, 1.1);
      dummy.updateMatrix();
      distantSpires.setMatrixAt(spireIdx++, dummy.matrix);
    }
  }
  distTops.instanceMatrix.needsUpdate = true;
  distUnders.instanceMatrix.needsUpdate = true;
  streams.instanceMatrix.needsUpdate = true;
  distantSpires.instanceMatrix.needsUpdate = true;
  root.add(distTops);
  root.add(distUnders);
  root.add(streams);
  root.add(distantSpires);

  // 4. Consolidated Instanced Layered Clouds (1 draw call, 36 clouds across 3 depth layers)
  const cloudCount = 36;
  const cloudTexture = track(createSoftCloudTexture());
  const cloudGeo = track(new THREE.PlaneGeometry(24, 12));
  const cloudMat = track(
    new THREE.MeshBasicMaterial({
      map: cloudTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
    }),
  );
  const cloudsMesh = new THREE.InstancedMesh(cloudGeo, cloudMat, cloudCount);
  const cloudSeeds = Array.from({ length: cloudCount }, (_, i) => {
    const angle = (i / cloudCount) * Math.PI * 2 + (i % 3) * 0.22;
    const layer = i % 3;
    const radius = 34 + layer * 20;
    return {
      baseX: Math.cos(angle) * radius,
      baseY: -2.0 + layer * 4.8 + Math.sin(i * 1.7) * 1.6,
      baseZ: Math.sin(angle) * radius - 22,
      scale: 0.88 + layer * 0.46,
      speed: 0.014 + layer * 0.007,
      parallax: 0.07 + layer * 0.05,
    };
  });
  root.add(cloudsMesh);

  // 5. Starting Floating Botanical Island (rounded underside)
  const islandGroup = new THREE.Group();
  root.add(islandGroup);

  const topGeo = track(new THREE.CylinderGeometry(5.2, 4.85, 0.68, 36));
  const topMat = track(
    new THREE.MeshStandardMaterial({
      color: "#f4d2dc",
      roughness: 0.9,
      metalness: 0.02,
    }),
  );
  const topMesh = new THREE.Mesh(topGeo, topMat);
  topMesh.position.y = -0.34;
  topMesh.receiveShadow = tier.shadowsEnabled;
  islandGroup.add(topMesh);

  const rockGeo = track(createRoundedIslandUndersideGeo(4.8, 3.6, 26));
  const rockMat = track(
    new THREE.MeshStandardMaterial({
      color: "#dcaab9",
      emissive: "#d198aa",
      emissiveIntensity: 0.14,
      roughness: 0.92,
      metalness: 0.02,
    }),
  );
  const rockMesh = new THREE.Mesh(rockGeo, rockMat);
  rockMesh.position.y = -0.66;
  islandGroup.add(rockMesh);

  const rimAuraGeo = track(new THREE.RingGeometry(5.0, 5.45, 48));
  const rimAuraMat = track(
    new THREE.MeshBasicMaterial({
      color: "#fff3ef",
      transparent: true,
      opacity: 0.46,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const rimAura = new THREE.Mesh(rimAuraGeo, rimAuraMat);
  rimAura.rotation.x = -Math.PI / 2;
  rimAura.position.y = 0.02;
  islandGroup.add(rimAura);

  // 6. Asymmetrical multi-petal botanical clusters + sage leaves on starting island (3 draw calls)
  const flowerCount = 34;
  const petalsPerFlower = 5;
  const blossomPetalGeo = track(new THREE.SphereGeometry(0.11, 5, 4));
  blossomPetalGeo.scale(0.85, 0.38, 1.55);
  const blossomPetalMat = track(
    new THREE.MeshStandardMaterial({
      color: "#f8b8cb",
      emissive: "#e37698",
      emissiveIntensity: 0.16,
      roughness: 0.58,
    }),
  );
  const blossomPetals = new THREE.InstancedMesh(
    blossomPetalGeo,
    blossomPetalMat,
    flowerCount * petalsPerFlower,
  );
  blossomPetals.castShadow = tier.shadowsEnabled;

  const centerGeo = track(new THREE.SphereGeometry(0.075, 6, 4));
  const centerMat = track(
    new THREE.MeshStandardMaterial({
      color: "#fff1d2",
      emissive: "#f7cf9c",
      emissiveIntensity: 0.25,
      roughness: 0.45,
    }),
  );
  const flowerCenters = new THREE.InstancedMesh(
    centerGeo,
    centerMat,
    flowerCount,
  );

  const leafGeo = track(new THREE.SphereGeometry(0.13, 5, 4));
  leafGeo.scale(0.55, 0.18, 1.45);
  const leafMat = track(
    new THREE.MeshStandardMaterial({
      color: "#b7ccb5",
      roughness: 0.78,
    }),
  );
  const flowerLeaves = new THREE.InstancedMesh(
    leafGeo,
    leafMat,
    flowerCount * 2,
  );

  const flowerSeeds: Array<{
    x: number;
    z: number;
    phase: number;
    baseScale: number;
    sway: boolean;
  }> = [];
  const tempColor = new THREE.Color();
  const palette = ["#f8b8cb", "#fad0c4", "#f49fb8"];
  // Clustered asymmetric placement (avoiding center path entry)
  for (let i = 0; i < flowerCount; i++) {
    const cluster = Math.floor(i / 3);
    const baseAngle = cluster * 0.58 + 0.35;
    const a = baseAngle + ((i % 3) - 1) * 0.14;
    const r = 3.1 + ((i * 13) % 7) * 0.25;
    flowerSeeds.push({
      x: Math.cos(a) * r,
      z: Math.sin(a) * r,
      phase: i * 0.45,
      baseScale: 0.72 + (i % 4) * 0.16,
      sway: i % 3 === 0, // Animate selected flowers only
    });
    tempColor.set(palette[i % palette.length]);
    for (let p = 0; p < petalsPerFlower; p++) {
      blossomPetals.setColorAt(i * petalsPerFlower + p, tempColor);
    }
  }
  if (blossomPetals.instanceColor) blossomPetals.instanceColor.needsUpdate = true;

  islandGroup.add(blossomPetals);
  islandGroup.add(flowerCenters);
  islandGroup.add(flowerLeaves);

  // 6b. Soft organic botanical garden mounds & rounded rosebuds (2 instanced draw calls)
  const moundCount = 16;
  const moundGeo = track(new THREE.SphereGeometry(0.68, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5));
  moundGeo.scale(1.35, 0.28, 1.05);
  const moundMat = track(
    new THREE.MeshStandardMaterial({
      color: "#d4e4d2",
      emissive: "#c8dcc6",
      emissiveIntensity: 0.1,
      roughness: 0.9,
    }),
  );
  const gardenMounds = new THREE.InstancedMesh(moundGeo, moundMat, moundCount);
  const budCount = 22;
  const budGeo = track(new THREE.SphereGeometry(0.08, 8, 6));
  budGeo.scale(0.85, 1.35, 0.85);
  const budMat = track(
    new THREE.MeshStandardMaterial({
      color: "#f7b2c6",
      emissive: "#e57f9e",
      emissiveIntensity: 0.16,
      roughness: 0.52,
    }),
  );
  const uprightBuds = new THREE.InstancedMesh(budGeo, budMat, budCount);

  for (let i = 0; i < moundCount; i++) {
    const a = 0.42 + (i / moundCount) * (Math.PI * 2 - 0.84);
    const r = 3.25 + (i % 3) * 0.52;
    dummy.position.set(Math.cos(a) * r, -0.02, Math.sin(a) * r);
    dummy.rotation.set(0, a * 1.4, 0);
    dummy.scale.set(0.75 + (i % 3) * 0.22, 0.85 + (i % 2) * 0.3, 0.8 + (i % 3) * 0.18);
    dummy.updateMatrix();
    gardenMounds.setMatrixAt(i, dummy.matrix);
    gardenMounds.setColorAt(i, tempColor.set(i % 2 === 0 ? "#cde0cc" : "#f5d7e0"));
  }
  if (gardenMounds.instanceColor) gardenMounds.instanceColor.needsUpdate = true;
  gardenMounds.instanceMatrix.needsUpdate = true;
  islandGroup.add(gardenMounds);

  for (let i = 0; i < budCount; i++) {
    const f = flowerSeeds[i % flowerSeeds.length];
    const jitterA = i * 1.1;
    dummy.position.set(
      f.x + Math.cos(jitterA) * 0.22,
      0.13 + (i % 3) * 0.04,
      f.z + Math.sin(jitterA) * 0.22,
    );
    dummy.rotation.set(((i % 3) - 1) * 0.12, jitterA, ((i % 2) - 0.5) * 0.1);
    dummy.scale.setScalar(0.75 + (i % 3) * 0.18);
    dummy.updateMatrix();
    uprightBuds.setMatrixAt(i, dummy.matrix);
    uprightBuds.setColorAt(i, tempColor.set(palette[(i + 1) % palette.length]));
  }
  if (uprightBuds.instanceColor) uprightBuds.instanceColor.needsUpdate = true;
  uprightBuds.instanceMatrix.needsUpdate = true;
  islandGroup.add(uprightBuds);

  // 7. Instanced butterflies with natural, varied non-repetitive flight paths (1 draw call)
  const wingGeo = track(new THREE.PlaneGeometry(0.14, 0.18));
  const wingMat = track(
    new THREE.MeshBasicMaterial({
      color: "#ffe8ef",
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    }),
  );
  const butterflies = new THREE.InstancedMesh(
    wingGeo,
    wingMat,
    tier.butterflyCount * 2,
  );
  const butterflySeeds = Array.from({ length: tier.butterflyCount }, (_, i) => ({
    cx: (i % 2 === 0 ? -1 : 1) * (2.6 + (i % 5) * 0.8),
    cz: -i * 2.5 + 1.2,
    rx: 1.4 + (i % 4) * 0.6,
    rz: 1.8 + (i % 3) * 0.7,
    yBase: 1.1 + (i % 4) * 0.45,
    speedX: 0.42 + (i % 5) * 0.11,
    speedZ: 0.31 + (i % 3) * 0.13,
    flapSpeed: 7.5 + (i % 4) * 1.4,
    phase: i * 1.37,
  }));
  for (let i = 0; i < tier.butterflyCount; i++) {
    tempColor.set(i % 2 === 0 ? "#ffdce8" : "#ffe6d4");
    butterflies.setColorAt(i * 2, tempColor);
    butterflies.setColorAt(i * 2 + 1, tempColor);
  }
  if (butterflies.instanceColor) butterflies.instanceColor.needsUpdate = true;
  root.add(butterflies);

  // 8. Organic feathered rose petals (restrained size & density, kept clear of character head & camera)
  const restrainedPetalCount = Math.round(tier.petalCount * 0.5);
  const petalTexture = track(createPetalTexture());
  const petalGeo = track(new THREE.PlaneGeometry(0.13, 0.17));
  const petalMat = track(
    new THREE.MeshBasicMaterial({
      map: petalTexture,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      alphaTest: 0.04,
    }),
  );
  const petals = new THREE.InstancedMesh(
    petalGeo,
    petalMat,
    restrainedPetalCount,
  );
  const petalSeeds = Array.from({ length: restrainedPetalCount }, (_, i) => ({
    angle: (i / restrainedPetalCount) * Math.PI * 2 * 3,
    radius: 2.9 + ((i * 37) % 100) * 0.055, // Keep clear of center path, character head & camera
    yBase: ((i * 19) % 100) * 0.048,
    speed: 0.18 + (i % 5) * 0.04,
    scale: 0.55 + (i % 4) * 0.12,
    phase: i * 0.7,
  }));
  root.add(petals);

  // 9. Restrained soft floating light motes
  const restrainedLightCount = Math.round(tier.lightCount * 0.65);
  const lightGeo = track(new THREE.SphereGeometry(0.045, 6, 5));
  const lightMat = track(
    new THREE.MeshBasicMaterial({
      color: "#fff7e4",
      transparent: true,
      opacity: 0.78,
    }),
  );
  const lights = new THREE.InstancedMesh(
    lightGeo,
    lightMat,
    restrainedLightCount,
  );
  const lightSeeds = Array.from({ length: restrainedLightCount }, (_, i) => ({
    angle: (i / restrainedLightCount) * Math.PI * 2 * 5,
    radius: 2.2 + ((i * 53) % 100) * 0.07,
    yBase: 0.55 + ((i * 29) % 100) * 0.045,
    phase: i * 0.6,
  }));
  root.add(lights);

  const dayZenith = new THREE.Color("#fff7ef");
  const dayUpper = new THREE.Color("#fde3e8");
  const dayHorizon = new THREE.Color("#f5c2d1");
  const dayPeach = new THREE.Color("#fce0cc");
  const dayFog = new THREE.Color("#f8d6df");

  const nightZenith = new THREE.Color("#4a283d");
  const nightUpper = new THREE.Color("#7a3e5c");
  const nightHorizon = new THREE.Color("#b86b86");
  const nightPeach = new THREE.Color("#f2b3a8");
  const nightFog = new THREE.Color("#6b3b54");

  const dayCloudColor = new THREE.Color("#ffffff");
  const nightCloudColor = new THREE.Color("#d9a2b6");
  let staticFlowersUploaded = false;

  const update = (
    elapsedSec: number,
    _dt: number,
    camera: THREE.Camera,
    nightBlend = 0,
  ) => {
    const motionScale = prefersReduced ? 0.15 : 1;
    sky.material.uniforms.uTime.value = elapsedSec * motionScale;

    if (nightBlend > 0.001) {
      cloudMat.color.copy(dayCloudColor).lerp(nightCloudColor, nightBlend);
      cloudMat.opacity = 0.68 - nightBlend * 0.28;
      sky.material.uniforms.uZenith.value
        .copy(dayZenith)
        .lerp(nightZenith, nightBlend);
      sky.material.uniforms.uUpper.value
        .copy(dayUpper)
        .lerp(nightUpper, nightBlend);
      sky.material.uniforms.uHorizon.value
        .copy(dayHorizon)
        .lerp(nightHorizon, nightBlend);
      sky.material.uniforms.uPeachGlow.value
        .copy(dayPeach)
        .lerp(nightPeach, nightBlend);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(dayFog).lerp(nightFog, nightBlend);
      }
      hemi.intensity = 1.18 - nightBlend * 0.42;
      keyLight.intensity = 1.45 - nightBlend * 0.65;
      rimLight.intensity = 0.72 + nightBlend * 0.32;
    } else {
      sky.material.uniforms.uZenith.value.copy(dayZenith);
      sky.material.uniforms.uUpper.value.copy(dayUpper);
      sky.material.uniforms.uHorizon.value.copy(dayHorizon);
      sky.material.uniforms.uPeachGlow.value.copy(dayPeach);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(dayFog);
      }
      cloudMat.color.copy(dayCloudColor);
      cloudMat.opacity = 0.68;
      hemi.intensity = 1.18;
      keyLight.intensity = 1.45;
      rimLight.intensity = 0.72;
    }

    islandGroup.position.y = Math.sin(elapsedSec * 0.75) * 0.08 * motionScale;

    // Update instanced clouds (face camera gently)
    for (let i = 0; i < cloudCount; i++) {
      const c = cloudSeeds[i];
      const drift = elapsedSec * c.speed * motionScale;
      dummy.position.set(
        c.baseX + Math.sin(drift) * 1.8 + camera.position.x * c.parallax * 0.3,
        c.baseY,
        c.baseZ + Math.cos(drift) * 1.2 + camera.position.z * c.parallax * 0.3,
      );
      dummy.lookAt(camera.position.x, c.baseY, camera.position.z);
      dummy.scale.setScalar(c.scale);
      dummy.updateMatrix();
      cloudsMesh.setMatrixAt(i, dummy.matrix);
    }
    cloudsMesh.instanceMatrix.needsUpdate = true;

    // Selected flowers open & sway gently (skip static flowers once fully open)
    const openWave = Math.min(1, 0.55 + elapsedSec * 0.35);
    let uploadedFlowers = false;
    for (let i = 0; i < flowerCount; i++) {
      const s = flowerSeeds[i];
      if (staticFlowersUploaded && !s.sway) continue;
      uploadedFlowers = true;
      const pulse = s.sway
        ? 1 + Math.sin(elapsedSec * 1.4 + s.phase) * 0.08 * motionScale
        : 1;
      const sc = s.baseScale * openWave * pulse;

      dummy.position.set(s.x, 0.11 * sc, s.z);
      dummy.rotation.set(0, s.phase, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      flowerCenters.setMatrixAt(i, dummy.matrix);

      for (let p = 0; p < petalsPerFlower; p++) {
        const pa = (p / petalsPerFlower) * Math.PI * 2 + s.phase;
        dummy.position.set(
          s.x + Math.cos(pa) * 0.14 * sc,
          0.1 * sc,
          s.z + Math.sin(pa) * 0.14 * sc,
        );
        dummy.rotation.set(0.22, -pa + Math.PI / 2, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        blossomPetals.setMatrixAt(i * petalsPerFlower + p, dummy.matrix);
      }

      for (let l = 0; l < 2; l++) {
        const la = s.phase + l * 2.4;
        dummy.position.set(
          s.x + Math.cos(la) * 0.18 * sc,
          0.03,
          s.z + Math.sin(la) * 0.18 * sc,
        );
        dummy.rotation.set(0, -la + Math.PI / 2, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        flowerLeaves.setMatrixAt(i * 2 + l, dummy.matrix);
      }
    }
    if (openWave >= 1) staticFlowersUploaded = true;
    if (uploadedFlowers) {
      flowerCenters.instanceMatrix.needsUpdate = true;
      blossomPetals.instanceMatrix.needsUpdate = true;
      flowerLeaves.instanceMatrix.needsUpdate = true;
    }

    // Varied organic butterfly trajectories
    for (let i = 0; i < tier.butterflyCount; i++) {
      const b = butterflySeeds[i];
      const tx = elapsedSec * b.speedX * motionScale + b.phase;
      const tz = elapsedSec * b.speedZ * motionScale + b.phase * 0.7;
      const bx = b.cx + Math.sin(tx) * b.rx + Math.cos(tx * 0.5) * 0.4;
      const by = b.yBase + Math.sin(tx * 1.7 + tz) * 0.28;
      const bz = b.cz + Math.cos(tz) * b.rz;
      const flap = Math.sin(elapsedSec * b.flapSpeed * motionScale + b.phase) * 0.65;

      dummy.position.set(bx - 0.05, by, bz);
      dummy.rotation.set(0.28, tx * 0.5, flap);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      butterflies.setMatrixAt(i * 2, dummy.matrix);

      dummy.position.set(bx + 0.05, by, bz);
      dummy.rotation.set(0.28, tx * 0.5, -flap);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      butterflies.setMatrixAt(i * 2 + 1, dummy.matrix);
    }
    butterflies.instanceMatrix.needsUpdate = true;

    // Feathered drifting petals
    for (let i = 0; i < restrainedPetalCount; i++) {
      const p = petalSeeds[i];
      const t = elapsedSec * p.speed * motionScale + p.phase;
      const y = ((p.yBase - t * 0.4) % 5.2 + 5.2) % 5.2;
      dummy.position.set(
        Math.cos(p.angle + t * 0.45) * p.radius,
        y + 0.22,
        Math.sin(p.angle + t * 0.45) * p.radius,
      );
      dummy.rotation.set(t * 0.9, t * 0.7, Math.sin(t) * 0.55);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      petals.setMatrixAt(i, dummy.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;

    // Soft floating light motes
    for (let i = 0; i < restrainedLightCount; i++) {
      const l = lightSeeds[i];
      const t = elapsedSec * 0.75 * motionScale + l.phase;
      dummy.position.set(
        Math.cos(l.angle + t * 0.1) * l.radius,
        l.yBase + Math.sin(t * 1.2) * 0.28,
        Math.sin(l.angle + t * 0.1) * l.radius,
      );
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(0.7 + Math.sin(t * 1.9) * 0.25);
      dummy.updateMatrix();
      lights.setMatrixAt(i, dummy.matrix);
    }
    lights.instanceMatrix.needsUpdate = true;
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
    scene.remove(root);
  };

  return { update, dispose };
}
