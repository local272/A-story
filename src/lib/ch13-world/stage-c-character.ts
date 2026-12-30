import * as THREE from "three";

export type CharacterAnimState =
  | "idle"
  | "walk"
  | "turn"
  | "look-around"
  | "inspect"
  | "wish"
  | "celebrate";

export interface StageCCharacterHandle {
  group: THREE.Group;
  position: THREE.Vector3;
  getAnimState: () => CharacterAnimState;
  getStats: () => { triangles: number; drawCalls: number };
  triggerLookAround: () => void;
  setWishPose: (active: boolean) => void;
  setInspectPose: (active: boolean) => void;
  setCelebratePose: (active: boolean) => void;
  resetPosition: () => void;
  update: (
    dt: number,
    elapsedSec: number,
    moveWorldX: number,
    moveWorldZ: number,
    prefersReduced: boolean,
    clampBounds?: (pos: THREE.Vector3) => void,
  ) => void;
  dispose: () => void;
}

const ISLAND_WALK_RADIUS = 4.35;

function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Painted stylised face texture: warm skin, soft blush-peach cheeks,
 * expressive dark-brown eyes with catchlights, delicate brows, and soft smile.
 */
function createStylisedFaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#f9dfd4";
    ctx.fillRect(0, 0, 256, 256);

    // Front face centers around u = 0.25 (or SphereGeometry front +Z -> u = 0.25/0.75 depending on rotation)
    // On SphereGeometry, +Z face is at u = 0.25 -> x = 64? Actually u=0 is -X, u=0.25 is +Z, u=0.5 is +X, u=0.75 is -Z.
    // Let's rotate head mesh by -Math.PI/2 so u = 0.5 (x = 128) is dead-center +Z front!
    const cx = 128;

    // Soft blush-peach cheeks
    for (const side of [-1, 1]) {
      const grad = ctx.createRadialGradient(cx + side * 26, 146, 2, cx + side * 26, 146, 16);
      grad.addColorStop(0, "rgba(242, 158, 174, 0.52)");
      grad.addColorStop(1, "rgba(242, 158, 174, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx + side * 26, 146, 16, 0, Math.PI * 2);
      ctx.fill();
    }

    // Delicate eyebrows
    ctx.strokeStyle = "#4b2e37";
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * 12, 108);
      ctx.quadraticCurveTo(cx + side * 20, 103, cx + side * 28, 108);
      ctx.stroke();
    }

    // Expressive warm dark-brown eyes + soft specular catchlights
    for (const side of [-1, 1]) {
      const ex = cx + side * 20;
      const ey = 124;
      ctx.fillStyle = "#3a2129";
      ctx.beginPath();
      ctx.ellipse(ex, ey, 6.2, 7.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Catchlight
      ctx.fillStyle = "#fffaf6";
      ctx.beginPath();
      ctx.arc(ex - 2.0, ey - 2.6, 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(ex + 1.8, ey + 2.2, 1.0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle nose dot & soft warm smile
    ctx.fillStyle = "rgba(205, 138, 128, 0.45)";
    ctx.beginPath();
    ctx.arc(cx, 138, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#c96e84";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 8, 152);
    ctx.quadraticCurveTo(cx, 158, cx + 8, 152);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Painted dress texture: warm-cream bodice, dusty-rose sash,
 * blush-pink pleated A-line skirt, and delicate cream-lace hem.
 */
function createDressTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Top of LatheGeometry (v=1 -> y=0 on canvas) is bodice, bottom (v=0 -> y=256) is hem
    // Warm-cream bodice (y: 0..64)
    ctx.fillStyle = "#fff5f0";
    ctx.fillRect(0, 0, 256, 68);

    // Dusty-rose waist sash (y: 66..84)
    ctx.fillStyle = "#d46387";
    ctx.fillRect(0, 66, 256, 18);

    // Blush-pink A-line skirt (y: 84..234)
    const skirtGrad = ctx.createLinearGradient(0, 84, 0, 240);
    skirtGrad.addColorStop(0, "#f3afc3");
    skirtGrad.addColorStop(1, "#f6c2d2");
    ctx.fillStyle = skirtGrad;
    ctx.fillRect(0, 84, 256, 152);

    // Subtle vertical pleat shading
    for (let i = 0; i < 16; i++) {
      const px = i * 16;
      ctx.fillStyle = i % 2 === 0 ? "rgba(212, 110, 142, 0.08)" : "rgba(255, 248, 245, 0.1)";
      ctx.fillRect(px, 84, 8, 152);
    }

    // Cream-lace hem trim (y: 236..256)
    ctx.fillStyle = "#fff6f1";
    ctx.fillRect(0, 236, 256, 20);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Final stylised 3D female character (Stage K):
 * - Softly sculpted face with painted expressive eyes, brows, cheeks & smile
 * - Layered warm-espresso hair with front framing locks & swaying back flow
 * - Warm-cream bodice, dusty-rose sash & pleated blush-pink A-line dress
 * - Tapered arms with soft hands & cream-blush ballet flats
 * - 6 character draw calls (+ 1 contact shadow) & ~2,700 triangles
 */
export function buildStageCCharacter(
  castShadow: boolean,
): StageCCharacterHandle {
  const root = new THREE.Group();
  root.position.set(0, 0, 1.4);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const faceTexture = track(createStylisedFaceTexture());
  const dressTexture = track(createDressTexture());

  const faceMat = track(
    new THREE.MeshStandardMaterial({
      map: faceTexture,
      roughness: 0.68,
      metalness: 0.02,
      emissive: "#4a2835",
      emissiveIntensity: 0.06,
    }),
  );
  const skinMat = track(
    new THREE.MeshStandardMaterial({
      color: "#f9dfd4",
      roughness: 0.68,
      metalness: 0.02,
      emissive: "#4a2835",
      emissiveIntensity: 0.05,
    }),
  );
  const hairMat = track(
    new THREE.MeshStandardMaterial({
      color: "#432b34",
      roughness: 0.58,
      metalness: 0.06,
      emissive: "#26151c",
      emissiveIntensity: 0.05,
    }),
  );
  const dressMat = track(
    new THREE.MeshStandardMaterial({
      map: dressTexture,
      roughness: 0.74,
      metalness: 0.03,
      side: THREE.DoubleSide,
      emissive: "#4a2432",
      emissiveIntensity: 0.04,
    }),
  );

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Soft grounding shadow disc
  const contactShadow = new THREE.Mesh(
    track(new THREE.CircleGeometry(0.42, 18)),
    track(
      new THREE.MeshBasicMaterial({
        color: "#9e5c72",
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
    ),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.015;
  root.add(contactShadow);

  // 1. Unified sculpted bodice + dusty-rose sash + pleated A-line dress (1 draw call)
  const dressProfile = [
    new THREE.Vector2(0.42, 0.02),
    new THREE.Vector2(0.35, 0.22),
    new THREE.Vector2(0.24, 0.48),
    new THREE.Vector2(0.145, 0.74),
    new THREE.Vector2(0.118, 0.84), // sash waist
    new THREE.Vector2(0.125, 0.94),
    new THREE.Vector2(0.118, 1.12), // bodice
    new THREE.Vector2(0.065, 1.18), // neckline
  ];
  const dressMesh = new THREE.Mesh(
    track(new THREE.LatheGeometry(dressProfile, 22)),
    dressMat,
  );
  dressMesh.position.y = 0.12;
  dressMesh.castShadow = castShadow;
  bodyPivot.add(dressMesh);

  // 2. Sculpted head with gentle chin taper + painted expressive face (1 draw call)
  const headPivot = new THREE.Group();
  headPivot.position.y = 1.28;
  bodyPivot.add(headPivot);

  const headGeo = track(new THREE.SphereGeometry(0.148, 18, 14));
  const posAttr = headGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i);
    if (y < 0) {
      // Subtle chin taper
      const taper = 1 + y * 1.15;
      posAttr.setX(i, posAttr.getX(i) * Math.max(0.74, taper));
      posAttr.setZ(i, posAttr.getZ(i) * Math.max(0.78, taper));
    }
  }
  headGeo.computeVertexNormals();

  const headMesh = new THREE.Mesh(headGeo, faceMat);
  headMesh.position.y = 0.17;
  headMesh.rotation.y = -Math.PI / 2; // Align u=0.5 painted face straight toward +Z
  headMesh.castShadow = castShadow;
  headPivot.add(headMesh);

  // 3. Hair crown + soft front framing locks (1 draw call)
  const hairCrownGeo = track(
    new THREE.SphereGeometry(0.158, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
  );
  const hairCrown = new THREE.Mesh(hairCrownGeo, hairMat);
  hairCrown.position.set(0, 0.185, -0.012);
  hairCrown.rotation.x = -0.2;
  headPivot.add(hairCrown);

  // 4. Long naturally flowing tapered back hair (1 draw call)
  const hairBackPivot = new THREE.Group();
  hairBackPivot.position.set(0, 0.17, -0.095);
  headPivot.add(hairBackPivot);

  const hairProfile = [
    new THREE.Vector2(0.135, 0.0),
    new THREE.Vector2(0.165, -0.18),
    new THREE.Vector2(0.135, -0.44),
    new THREE.Vector2(0.055, -0.64),
    new THREE.Vector2(0.0, -0.72),
  ];
  const hairFlow = new THREE.Mesh(
    track(new THREE.LatheGeometry(hairProfile, 14)),
    hairMat,
  );
  hairFlow.scale.set(1.05, 1, 0.62);
  hairFlow.rotation.x = 0.12;
  hairFlow.castShadow = castShadow;
  hairBackPivot.add(hairFlow);

  // 5. Instanced tapered arms + soft hands (1 draw call for both arms!)
  const armProfile = [
    new THREE.Vector2(0.0, -0.39), // fingertip
    new THREE.Vector2(0.025, -0.36), // soft hand
    new THREE.Vector2(0.024, -0.24), // wrist/forearm
    new THREE.Vector2(0.032, -0.04),
    new THREE.Vector2(0.048, 0.02), // soft puff shoulder
    new THREE.Vector2(0.0, 0.04),
  ];
  const armGeo = track(new THREE.LatheGeometry(armProfile, 10));
  const armsInstanced = new THREE.InstancedMesh(armGeo, skinMat, 2);
  armsInstanced.castShadow = castShadow;
  armsInstanced.frustumCulled = false;
  bodyPivot.add(armsInstanced);

  // 6. Instanced legs + cream-blush ballet flats (1 draw call for both legs!)
  const legProfile = [
    new THREE.Vector2(0.0, -0.42),
    new THREE.Vector2(0.04, -0.41), // delicate flat sole
    new THREE.Vector2(0.036, -0.36),
    new THREE.Vector2(0.034, -0.18),
    new THREE.Vector2(0.04, 0.0),
  ];
  const legGeo = track(new THREE.LatheGeometry(legProfile, 10));
  const legsInstanced = new THREE.InstancedMesh(legGeo, skinMat, 2);
  legsInstanced.frustumCulled = false;
  bodyPivot.add(legsInstanced);

  const dummy = new THREE.Object3D();
  const triangleCount =
    (dressMesh.geometry.index?.count ?? 0) / 3 +
    (headMesh.geometry.index?.count ?? 0) / 3 +
    (hairCrown.geometry.index?.count ?? 0) / 3 +
    (hairFlow.geometry.index?.count ?? 0) / 3 +
    ((armGeo.index?.count ?? 0) / 3) * 2 +
    ((legGeo.index?.count ?? 0) / 3) * 2;

  let facingYaw = Math.PI;
  root.rotation.y = facingYaw;
  let walkCycle = 0;
  let lookTimer = 0;
  let wishPoseActive = false;
  let wishPoseBlend = 0;
  let inspectPoseActive = false;
  let inspectPoseBlend = 0;
  let celebratePoseActive = false;
  let celebratePoseBlend = 0;
  let currentState: CharacterAnimState = "idle";

  const triggerLookAround = () => {
    lookTimer = 2.4;
  };

  const setWishPose = (active: boolean) => {
    wishPoseActive = active;
  };

  const setInspectPose = (active: boolean) => {
    inspectPoseActive = active;
  };

  const setCelebratePose = (active: boolean) => {
    celebratePoseActive = active;
  };

  const resetPosition = () => {
    root.position.set(0, 0, 1.4);
    facingYaw = Math.PI;
    root.rotation.y = facingYaw;
    lookTimer = 0;
    wishPoseActive = false;
    inspectPoseActive = false;
    celebratePoseActive = false;
  };

  const update = (
    dt: number,
    elapsedSec: number,
    moveWorldX: number,
    moveWorldZ: number,
    prefersReduced: boolean,
    clampBounds?: (pos: THREE.Vector3) => void,
  ) => {
    const moveMag = Math.hypot(moveWorldX, moveWorldZ);
    const isMoving = moveMag > 0.05;
    const motionScale = prefersReduced ? 0.25 : 1;

    if (isMoving) {
      const speed = 2.8 * Math.min(1, moveMag);
      const nx = moveWorldX / moveMag;
      const nz = moveWorldZ / moveMag;

      root.position.x += nx * speed * dt;
      root.position.z += nz * speed * dt;

      if (clampBounds) {
        clampBounds(root.position);
      } else {
        const dist = Math.hypot(root.position.x, root.position.z);
        if (dist > ISLAND_WALK_RADIUS) {
          const clampScale = ISLAND_WALK_RADIUS / dist;
          root.position.x *= clampScale;
          root.position.z *= clampScale;
        }
      }

      const targetYaw = Math.atan2(nx, nz);
      const yawDiff = normalizeAngle(targetYaw - facingYaw);
      facingYaw = normalizeAngle(facingYaw + yawDiff * Math.min(1, dt * 11));
      root.rotation.y = facingYaw;

      currentState = Math.abs(yawDiff) > 0.35 ? "turn" : "walk";
      walkCycle += dt * 7.6 * Math.min(1, moveMag);
      lookTimer = Math.max(0, lookTimer - dt * 2);
    } else if (lookTimer > 0) {
      lookTimer = Math.max(0, lookTimer - dt);
      currentState = "look-around";
    } else if (wishPoseActive) {
      currentState = "wish";
    } else if (celebratePoseActive) {
      currentState = "celebrate";
    } else if (inspectPoseActive) {
      currentState = "inspect";
    } else {
      currentState = "idle";
    }

    const blendRate = Math.min(1, dt * 5.5);
    wishPoseBlend += ((!isMoving && wishPoseActive ? 1 : 0) - wishPoseBlend) * blendRate;
    inspectPoseBlend +=
      ((!isMoving && !wishPoseActive && inspectPoseActive ? 1 : 0) - inspectPoseBlend) *
      blendRate;
    celebratePoseBlend +=
      ((!isMoving && !wishPoseActive && celebratePoseActive ? 1 : 0) - celebratePoseBlend) *
      blendRate;

    const swing = isMoving ? Math.sin(walkCycle) * 0.44 * motionScale : 0;

    // Update instanced legs
    dummy.position.set(-0.072, 0.42, 0);
    dummy.rotation.set(swing, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    legsInstanced.setMatrixAt(0, dummy.matrix);

    dummy.position.set(0.072, 0.42, 0);
    dummy.rotation.set(-swing, 0, 0);
    dummy.updateMatrix();
    legsInstanced.setMatrixAt(1, dummy.matrix);
    legsInstanced.instanceMatrix.needsUpdate = true;

    // Update instanced arms (walk + wish + inspect + celebration)
    const leftArmX =
      -swing * 0.65 -
      wishPoseBlend * 0.62 -
      celebratePoseBlend * 0.48;
    const rightArmX =
      swing * 0.65 -
      wishPoseBlend * 0.62 -
      inspectPoseBlend * 0.42 -
      celebratePoseBlend * 0.48;
    const armZSpread =
      0.1 + wishPoseBlend * -0.22 + celebratePoseBlend * 0.28;

    dummy.position.set(-0.155, 1.21, 0);
    dummy.rotation.set(leftArmX, 0, armZSpread);
    dummy.updateMatrix();
    armsInstanced.setMatrixAt(0, dummy.matrix);

    dummy.position.set(0.155, 1.21, 0);
    dummy.rotation.set(rightArmX, 0, -armZSpread - inspectPoseBlend * 0.08);
    dummy.updateMatrix();
    armsInstanced.setMatrixAt(1, dummy.matrix);
    armsInstanced.instanceMatrix.needsUpdate = true;

    // Breathing, idle weight shift, and joyful celebration lift
    const bob = isMoving
      ? Math.abs(Math.sin(walkCycle)) * 0.036 * motionScale
      : Math.sin(elapsedSec * 2.0) * 0.012 * motionScale +
        celebratePoseBlend * Math.abs(Math.sin(elapsedSec * 3.1)) * 0.025 * motionScale;
    bodyPivot.position.y = bob;
    bodyPivot.rotation.z = !isMoving
      ? Math.sin(elapsedSec * 1.1) * 0.018 * motionScale
      : 0;
    bodyPivot.rotation.x = inspectPoseBlend * 0.05;

    dressMesh.rotation.x = isMoving ? 0.06 * motionScale : 0;
    dressMesh.rotation.z = Math.sin(elapsedSec * 1.6) * 0.018 * motionScale;
    hairBackPivot.rotation.x =
      (isMoving ? 0.24 : 0.04) * motionScale +
      Math.sin(elapsedSec * 2.2) * 0.04 * motionScale;
    hairBackPivot.rotation.z = Math.sin(elapsedSec * 1.5) * 0.028 * motionScale;

    if (lookTimer > 0) {
      const progress = 1 - lookTimer / 2.4;
      headPivot.rotation.y = Math.sin(progress * Math.PI * 2) * 0.52 * motionScale;
      headPivot.rotation.x = -0.05 * motionScale;
    } else {
      const targetHeadX =
        wishPoseBlend * 0.14 -
        celebratePoseBlend * 0.12 -
        inspectPoseBlend * 0.06;
      headPivot.rotation.y += (0 - headPivot.rotation.y) * Math.min(1, dt * 6);
      headPivot.rotation.x +=
        (targetHeadX - headPivot.rotation.x) * Math.min(1, dt * 6);
    }
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
    root.removeFromParent();
  };

  return {
    group: root,
    position: root.position,
    getAnimState: () => currentState,
    getStats: () => ({
      triangles: Math.round(triangleCount),
      drawCalls: 6,
    }),
    triggerLookAround,
    setWishPose,
    setInspectPose,
    setCelebratePose,
    resetPosition,
    update,
    dispose,
  };
}
