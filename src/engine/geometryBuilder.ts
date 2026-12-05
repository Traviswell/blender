import * as THREE from 'three';
import { MaterialConfig, MeshPrimitiveType, ModifierConfig, SceneStats } from '../types/scene';
import { cloneImportedAsset } from './importedAssets';
import { applySavedSculptPositions } from './sculptEngine';

const _box = new THREE.Box3();
const _vec = new THREE.Vector3();

function applyDeforms(
  geometry: THREE.BufferGeometry,
  twistRadians: number,
  taperAmount: number,
  bendAmount: number
): void {
  const hasTwist = Math.abs(twistRadians) >= 0.001;
  const hasTaper = Math.abs(taperAmount) >= 0.001;
  const hasBend = Math.abs(bendAmount) >= 0.001;
  if (!hasTwist && !hasTaper && !hasBend) return;

  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    if (hasTaper) {
      const factor = Math.max(0.15, 1 + y * taperAmount);
      x *= factor;
      z *= factor;
    }

    if (hasTwist) {
      const angle = y * twistRadians;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const nx = x * cos - z * sin;
      const nz = x * sin + z * cos;
      x = nx;
      z = nz;
    }

    if (hasBend) {
      const angle = y * bendAmount;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const nx = x * cos - y * sin * 0.45;
      const ny = x * sin * 0.45 + y * cos;
      x = nx;
      y = ny;
    }

    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}

function createRoundedBoxGeometry(size: number, bevel: number, segs: number): THREE.BufferGeometry {
  const half = size * 0.5 - bevel;
  const shape = new THREE.Shape();
  shape.moveTo(-half, -half);
  shape.lineTo(half, -half);
  shape.lineTo(half, half);
  shape.lineTo(-half, half);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.05, size - bevel * 2),
    bevelEnabled: bevel > 0.005,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: Math.max(1, segs),
    curveSegments: Math.max(2, segs),
  });
  geo.center();
  return geo;
}

function createDialTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#232328';
    ctx.fillRect(0, 0, 512, 512);
    ctx.translate(256, 256);

    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 232, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const major = i % 6 === 0;
      const r1 = major ? 202 : 216;
      const r2 = 230;
      ctx.strokeStyle = major ? '#e87d0d' : '#71717a';
      ctx.lineWidth = major ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
      ctx.stroke();
    }

    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-180, 0);
    ctx.lineTo(180, 0);
    ctx.moveTo(0, -180);
    ctx.lineTo(0, 180);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let cachedDialTex: THREE.CanvasTexture | null = null;
function getDialTexture(maxAnisotropy: number): THREE.CanvasTexture {
  if (!cachedDialTex) {
    cachedDialTex = createDialTexture();
    cachedDialTex.anisotropy = maxAnisotropy;
  }
  return cachedDialTex;
}

function buildSuzanneUnit(
  baseMat: THREE.Material,
  accentMat: THREE.Material,
  subdiv: number,
  twist: number,
  taper: number,
  bend: number
): THREE.Group {
  const group = new THREE.Group();
  const seg = 16 + subdiv * 12;

  const collarGeo = new THREE.CylinderGeometry(0.62, 0.72, 0.16, seg);
  const collar = new THREE.Mesh(collarGeo, accentMat);
  collar.position.y = 0.08;
  group.add(collar);

  const neckGeo = new THREE.CylinderGeometry(0.24, 0.34, 0.32, seg);
  const neck = new THREE.Mesh(neckGeo, accentMat);
  neck.position.y = 0.3;
  group.add(neck);

  const craniumGeo = new THREE.SphereGeometry(0.58, seg, seg);
  applyDeforms(craniumGeo, twist, taper, bend);
  const cranium = new THREE.Mesh(craniumGeo, baseMat);
  cranium.position.set(0, 0.92, -0.04);
  cranium.scale.set(1.02, 0.96, 1.0);
  group.add(cranium);

  const snoutGeo = new THREE.SphereGeometry(0.38, seg, seg);
  const snout = new THREE.Mesh(snoutGeo, baseMat);
  snout.position.set(0, 0.74, 0.44);
  snout.scale.set(1.12, 0.74, 0.85);
  group.add(snout);

  const browGeo = createRoundedBoxGeometry(0.92, 0.06, Math.max(2, subdiv + 2));
  const brow = new THREE.Mesh(browGeo, baseMat);
  brow.position.set(0, 1.12, 0.42);
  brow.scale.set(1, 0.24, 0.36);
  group.add(brow);

  const earProfile = [
    new THREE.Vector2(0.01, -0.05),
    new THREE.Vector2(0.18, -0.03),
    new THREE.Vector2(0.32, 0.04),
    new THREE.Vector2(0.35, 0.09),
    new THREE.Vector2(0.27, 0.09),
    new THREE.Vector2(0.15, 0.01),
    new THREE.Vector2(0.01, -0.01),
  ];
  const earGeo = new THREE.LatheGeometry(earProfile, seg);

  const earL = new THREE.Mesh(earGeo, baseMat);
  earL.position.set(-0.62, 0.96, -0.06);
  earL.rotation.set(Math.PI / 2, 0, Math.PI / 2 - 0.22);
  group.add(earL);

  const earR = new THREE.Mesh(earGeo.clone(), baseMat);
  earR.position.set(0.62, 0.96, -0.06);
  earR.rotation.set(Math.PI / 2, 0, -Math.PI / 2 + 0.22);
  group.add(earR);

  const eyeGeo = new THREE.SphereGeometry(0.115, seg, seg);
  const eyeL = new THREE.Mesh(eyeGeo, accentMat);
  eyeL.position.set(-0.21, 0.98, 0.51);
  group.add(eyeL);

  const eyeR = new THREE.Mesh(eyeGeo.clone(), accentMat);
  eyeR.position.set(0.21, 0.98, 0.51);
  group.add(eyeR);

  return group;
}

function buildTurntableUnit(
  baseMat: THREE.Material,
  accentMat: THREE.Material,
  subdiv: number,
  maxAnisotropy: number
): THREE.Group {
  const group = new THREE.Group();
  const seg = 32 + subdiv * 16;

  const baseGeo = new THREE.CylinderGeometry(1.55, 1.65, 0.14, seg);
  const base = new THREE.Mesh(baseGeo, accentMat);
  base.position.y = 0.07;
  group.add(base);

  const ringGeo = new THREE.TorusGeometry(1.52, 0.045, 12, seg);
  const ring = new THREE.Mesh(ringGeo, baseMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.14;
  group.add(ring);

  const dialGeo = new THREE.CylinderGeometry(1.42, 1.42, 0.04, seg);
  const dialMat = new THREE.MeshStandardMaterial({
    map: getDialTexture(maxAnisotropy),
    roughness: 0.45,
    metalness: 0.25,
  });
  const dial = new THREE.Mesh(dialGeo, dialMat);
  dial.position.y = 0.16;
  group.add(dial);

  return group;
}

function buildLightUnit(
  primitive: 'point_light' | 'spot_light',
  matConfig: MaterialConfig
): THREE.Group {
  const group = new THREE.Group();
  const color = new THREE.Color(matConfig.color);
  const intensity = matConfig.lightIntensity ?? 18;
  const distance = matConfig.lightDistance ?? 18;

  const bulbGeo = new THREE.SphereGeometry(0.18, 12, 12);
  const bulbMat = new THREE.MeshBasicMaterial({ color });
  const bulb = new THREE.Mesh(bulbGeo, bulbMat);
  bulb.userData.isHelper = true;
  group.add(bulb);

  const haloGeo = new THREE.SphereGeometry(0.28, 12, 12);
  const haloMat = new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.65 });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.userData.isHelper = true;
  group.add(halo);

  if (primitive === 'point_light') {
    const light = new THREE.PointLight(color, intensity, distance, 2);
    light.castShadow = false;
    group.add(light);
  } else {
    const coneGeo = new THREE.ConeGeometry(0.45, 0.85, 12, 1, true);
    coneGeo.translate(0, -0.45, 0);
    const coneMat = new THREE.MeshBasicMaterial({
      color,
      wireframe: true,
      transparent: true,
      opacity: 0.6,
    });
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.userData.isHelper = true;
    group.add(cone);

    const spot = new THREE.SpotLight(color, intensity * 1.4, distance, Math.PI / 5, 0.45, 2);
    spot.castShadow = false;
    spot.target.position.set(0, -3, 0);
    group.add(spot);
    group.add(spot.target);
  }

  return group;
}

function buildCowUnit(
  baseMat: THREE.Material,
  accentMat: THREE.Material,
  subdiv: number
): THREE.Group {
  const group = new THREE.Group();
  const seg = 14 + subdiv * 10;
  const useDetailMats = baseMat instanceof THREE.MeshPhysicalMaterial;

  const spotMat = useDetailMats
    ? new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.78, metalness: 0.04 })
    : accentMat;
  const pinkMat = useDetailMats
    ? new THREE.MeshStandardMaterial({ color: '#f4a6b8', roughness: 0.62, metalness: 0.02 })
    : accentMat;
  const hornMat = useDetailMats
    ? new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.35, metalness: 0.08 })
    : accentMat;
  const eyeWhiteMat = useDetailMats
    ? new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25, metalness: 0.0 })
    : baseMat;

  // Barrel torso facing +Z
  const torsoGeo = new THREE.CapsuleGeometry(0.37, 0.78, 8, seg);
  torsoGeo.rotateX(Math.PI / 2);
  const torso = new THREE.Mesh(torsoGeo, baseMat);
  torso.position.set(0, 0.74, 0);
  torso.scale.set(0.96, 1.02, 1.0);
  group.add(torso);

  // Classic asymmetric dairy spots
  const spotSpecs: Array<{ pos: [number, number, number]; scale: [number, number, number] }> = [
    { pos: [-0.26, 0.84, 0.18], scale: [0.16, 0.22, 0.26] },
    { pos: [0.24, 0.76, -0.18], scale: [0.16, 0.24, 0.28] },
    { pos: [0.18, 0.98, 0.22], scale: [0.18, 0.15, 0.22] },
    { pos: [-0.18, 0.88, -0.34], scale: [0.2, 0.2, 0.2] },
  ];
  spotSpecs.forEach((sp) => {
    const patch = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), spotMat);
    patch.position.set(...sp.pos);
    patch.scale.set(...sp.scale);
    group.add(patch);
  });

  // Neck & head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.27, 0.4, seg), baseMat);
  neck.position.set(0, 0.92, 0.56);
  neck.rotation.x = 0.58;
  group.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.06, 0.82);
  headGroup.userData.animRole = 'cow_head';

  const cranium = new THREE.Mesh(createRoundedBoxGeometry(0.42, 0.06, 2), baseMat);
  cranium.scale.set(0.96, 0.92, 1.12);
  headGroup.add(cranium);

  const headSpot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), spotMat);
  headSpot.position.set(0.11, 0.09, 0.08);
  headSpot.scale.set(0.9, 0.95, 1.1);
  headGroup.add(headSpot);

  // Pink muzzle + nostrils
  const snout = new THREE.Mesh(createRoundedBoxGeometry(0.36, 0.05, 2), pinkMat);
  snout.position.set(0, -0.07, 0.26);
  snout.scale.set(0.95, 0.68, 0.58);
  headGroup.add(snout);

  [-0.08, 0.08].forEach((nx) => {
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), spotMat);
    nostril.position.set(nx, -0.06, 0.37);
    headGroup.add(nostril);
  });

  // Expressive eyes
  [-0.17, 0.17].forEach((ex) => {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), eyeWhiteMat);
    sclera.position.set(ex, 0.07, 0.16);
    headGroup.add(sclera);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), spotMat);
    pupil.position.set(ex * 1.08, 0.07, 0.195);
    headGroup.add(pupil);
  });

  // Curved horns & floppy ears
  const hornGeo = new THREE.ConeGeometry(0.055, 0.26, 10);
  [-1, 1].forEach((side) => {
    const horn = new THREE.Mesh(hornGeo.clone(), hornMat);
    horn.position.set(side * 0.18, 0.24, -0.04);
    horn.rotation.set(0.35, 0, -side * 0.62);
    headGroup.add(horn);

    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), side > 0 ? spotMat : baseMat);
    ear.position.set(side * 0.27, 0.09, -0.06);
    ear.scale.set(1.25, 0.42, 0.72);
    ear.rotation.z = -side * 0.35;
    headGroup.add(ear);
  });

  group.add(headGroup);

  // Udder underneath
  const udder = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), pinkMat);
  udder.position.set(0, 0.43, -0.26);
  udder.scale.set(1.05, 0.72, 1.1);
  group.add(udder);

  // Articulated 4 legs pivoted at hip/shoulder for galloping motion
  const legSpecs: Array<{ role: string; pos: [number, number, number] }> = [
    { role: 'leg_fl', pos: [-0.2, 0.56, 0.38] },
    { role: 'leg_fr', pos: [0.2, 0.56, 0.38] },
    { role: 'leg_bl', pos: [-0.2, 0.56, -0.36] },
    { role: 'leg_br', pos: [0.2, 0.56, -0.36] },
  ];
  const legGeo = new THREE.CylinderGeometry(0.082, 0.068, 0.44, 12);
  const hoofGeo = new THREE.CylinderGeometry(0.072, 0.08, 0.12, 12);

  legSpecs.forEach((ls) => {
    const pivot = new THREE.Group();
    pivot.position.set(...ls.pos);
    pivot.userData.animRole = ls.role;

    const legMesh = new THREE.Mesh(legGeo.clone(), baseMat);
    legMesh.position.y = -0.22;
    pivot.add(legMesh);

    const hoofMesh = new THREE.Mesh(hoofGeo.clone(), spotMat);
    hoofMesh.position.y = -0.5;
    pivot.add(hoofMesh);

    group.add(pivot);
  });

  // Pivoted whipping tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.88, -0.62);
  tailPivot.userData.animRole = 'cow_tail';

  const tailStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.018, 0.42, 8), baseMat);
  tailStem.position.set(0, -0.18, -0.06);
  tailStem.rotation.x = 0.32;
  tailPivot.add(tailStem);

  const tailTuft = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 8), spotMat);
  tailTuft.position.set(0, -0.38, -0.13);
  tailTuft.rotation.x = Math.PI + 0.32;
  tailPivot.add(tailTuft);

  group.add(tailPivot);
  return group;
}

function buildPoliceCarUnit(
  baseMat: THREE.Material,
  accentMat: THREE.Material,
  subdiv: number
): THREE.Group {
  const group = new THREE.Group();
  const seg = 16 + subdiv * 10;
  const useDetailMats = baseMat instanceof THREE.MeshPhysicalMaterial;

  const whiteLiveryMat = useDetailMats
    ? new THREE.MeshPhysicalMaterial({
        color: '#f8fafc',
        roughness: 0.2,
        metalness: 0.15,
        clearcoat: 0.9,
      })
    : accentMat;
  const glassMat = useDetailMats
    ? new THREE.MeshPhysicalMaterial({
        color: '#0f172a',
        roughness: 0.08,
        metalness: 0.25,
        clearcoat: 1.0,
      })
    : accentMat;
  const tireMat = useDetailMats
    ? new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.88, metalness: 0.05 })
    : accentMat;
  const chromeMat = useDetailMats
    ? new THREE.MeshStandardMaterial({ color: '#e4e4e7', roughness: 0.18, metalness: 0.92 })
    : baseMat;
  const headlightMat = useDetailMats
    ? new THREE.MeshStandardMaterial({
        color: '#fef9c3',
        emissive: '#fef08a',
        emissiveIntensity: 1.6,
        roughness: 0.2,
      })
    : accentMat;
  const taillightMat = useDetailMats
    ? new THREE.MeshStandardMaterial({
        color: '#ef4444',
        emissive: '#dc2626',
        emissiveIntensity: 1.2,
        roughness: 0.25,
      })
    : accentMat;
  const sirenRedMat = useDetailMats
    ? new THREE.MeshStandardMaterial({
        color: '#ef4444',
        emissive: '#ff1e1e',
        emissiveIntensity: 2.4,
        roughness: 0.15,
      })
    : accentMat;
  const sirenBlueMat = useDetailMats
    ? new THREE.MeshStandardMaterial({
        color: '#3b82f6',
        emissive: '#2563eb',
        emissiveIntensity: 2.4,
        roughness: 0.15,
      })
    : accentMat;

  // Lower sculpted black interceptor chassis facing +Z
  const hull = new THREE.Mesh(createRoundedBoxGeometry(1.34, 0.06, 2), baseMat);
  hull.position.set(0, 0.43, 0);
  hull.scale.set(1.0, 0.34, 1.98);
  group.add(hull);

  // White police doors & center livery belt
  const doorBelt = new THREE.Mesh(createRoundedBoxGeometry(1.36, 0.04, 2), whiteLiveryMat);
  doorBelt.position.set(0, 0.44, -0.02);
  doorBelt.scale.set(1.0, 0.29, 0.86);
  group.add(doorBelt);

  // Greenhouse / tinted cabin + white police roof cap
  const cabin = new THREE.Mesh(createRoundedBoxGeometry(1.08, 0.05, 2), glassMat);
  cabin.position.set(0, 0.78, -0.1);
  cabin.scale.set(1.0, 0.35, 0.92);
  group.add(cabin);

  const roofCap = new THREE.Mesh(createRoundedBoxGeometry(1.0, 0.04, 2), whiteLiveryMat);
  roofCap.position.set(0, 0.96, -0.1);
  roofCap.scale.set(0.96, 0.08, 0.74);
  group.add(roofCap);

  // Front police push-bumper ram bar
  const bullBar = new THREE.Mesh(createRoundedBoxGeometry(0.92, 0.03, 2), chromeMat);
  bullBar.position.set(0, 0.35, 1.38);
  bullBar.scale.set(1.0, 0.16, 0.1);
  group.add(bullBar);

  // Headlights & taillights
  const lampGeo = new THREE.BoxGeometry(0.22, 0.1, 0.06);
  [-0.44, 0.44].forEach((lx) => {
    const hl = new THREE.Mesh(lampGeo.clone(), headlightMat);
    hl.position.set(lx, 0.47, 1.33);
    group.add(hl);

    const tl = new THREE.Mesh(lampGeo.clone(), taillightMat);
    tl.position.set(lx, 0.49, -1.33);
    group.add(tl);
  });

  // Rooftop flashing red/blue lightbar
  const barMount = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.18), chromeMat);
  barMount.position.set(0, 1.03, -0.04);
  group.add(barMount);

  const redBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.16), sirenRedMat);
  redBeacon.position.set(-0.2, 1.07, -0.04);
  redBeacon.userData.animRole = 'siren_red';
  group.add(redBeacon);

  const blueBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.16), sirenBlueMat);
  blueBeacon.position.set(0.2, 1.07, -0.04);
  blueBeacon.userData.animRole = 'siren_blue';
  group.add(blueBeacon);

  // 4 spinning rubber tires with metallic rims
  const wheelCoords: Array<[number, number, number]> = [
    [-0.66, 0.27, 0.84],
    [0.66, 0.27, 0.84],
    [-0.66, 0.27, -0.84],
    [0.66, 0.27, -0.84],
  ];
  const tireGeo = new THREE.CylinderGeometry(0.27, 0.27, 0.2, seg);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.22, 12);
  rimGeo.rotateZ(Math.PI / 2);
  const lugGeo = new THREE.BoxGeometry(0.23, 0.22, 0.04);

  wheelCoords.forEach((wc) => {
    const wGroup = new THREE.Group();
    wGroup.position.set(...wc);
    wGroup.userData.animRole = 'wheel';

    wGroup.add(new THREE.Mesh(tireGeo.clone(), tireMat));
    wGroup.add(new THREE.Mesh(rimGeo.clone(), chromeMat));
    wGroup.add(new THREE.Mesh(lugGeo.clone(), tireMat));
    group.add(wGroup);
  });

  return group;
}

function buildHighwayUnit(
  baseMat: THREE.Material,
  accentMat: THREE.Material,
  subdiv: number
): THREE.Group {
  const group = new THREE.Group();
  const useDetailMats = baseMat instanceof THREE.MeshPhysicalMaterial;

  const shoulderMat = useDetailMats
    ? new THREE.MeshStandardMaterial({ color: '#3b3630', roughness: 0.94, metalness: 0.02 })
    : accentMat;
  const roadMat = useDetailMats
    ? new THREE.MeshStandardMaterial({ color: '#202228', roughness: 0.82, metalness: 0.06 })
    : baseMat;
  const stripeMat = useDetailMats
    ? new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.5, metalness: 0.05 })
    : accentMat;
  const edgeLineMat = useDetailMats
    ? new THREE.MeshStandardMaterial({ color: '#e4e4e7', roughness: 0.55, metalness: 0.05 })
    : accentMat;
  const coneMat = useDetailMats
    ? new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.45, metalness: 0.1 })
    : accentMat;

  // Desert / ground apron
  const apron = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 9.8, 0.04, 48), shoulderMat);
  apron.position.y = 0.02;
  group.add(apron);

  // Closed oval asphalt track (centerline rx=5.4, rz=3.2; track half-width=1.45)
  const curveSegs = 48 + subdiv * 16;
  const outerShape = new THREE.Shape();
  outerShape.absellipse(0, 0, 6.85, 4.65, 0, Math.PI * 2, false, 0);
  const innerHole = new THREE.Path();
  innerHole.absellipse(0, 0, 3.95, 1.75, 0, Math.PI * 2, true, 0);
  outerShape.holes.push(innerHole);

  const roadGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: 0.04,
    bevelEnabled: false,
    curveSegments: curveSegs,
  });
  roadGeo.rotateX(-Math.PI / 2);
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.position.y = 0.04;
  group.add(roadMesh);

  // Dashed yellow highway centerlines along centerline oval (rx=5.4, rz=3.2)
  const dashCount = 28;
  const dashGeo = new THREE.BoxGeometry(0.55, 0.014, 0.12);
  for (let i = 0; i < dashCount; i++) {
    const t = (i / dashCount) * Math.PI * 2;
    const x = Math.cos(t) * 5.4;
    const z = Math.sin(t) * 3.2;
    const tx = -Math.sin(t) * 5.4;
    const tz = Math.cos(t) * 3.2;
    const dash = new THREE.Mesh(dashGeo.clone(), stripeMat);
    dash.position.set(x, 0.088, z);
    dash.rotation.y = -Math.atan2(tz, tx);
    group.add(dash);
  }

  // Crisp inner & outer shoulder curb rings
  const innerCurbGeo = new THREE.TorusGeometry(1, 0.04, 8, curveSegs);
  innerCurbGeo.rotateX(Math.PI / 2);
  const innerCurb = new THREE.Mesh(innerCurbGeo, edgeLineMat);
  innerCurb.position.y = 0.08;
  innerCurb.scale.set(3.98, 1, 1.78);
  group.add(innerCurb);

  const outerCurb = new THREE.Mesh(innerCurbGeo.clone(), edgeLineMat);
  outerCurb.position.y = 0.08;
  outerCurb.scale.set(6.82, 1, 4.62);
  group.add(outerCurb);

  // Center highway safety cones / desert rocks to emphasize scale & speed
  const coneGeo = new THREE.ConeGeometry(0.16, 0.42, 12);
  [
    [-2.4, 0.25, 0.6],
    [0, 0.25, -0.7],
    [2.3, 0.25, 0.5],
  ].forEach(([cx, cy, cz]) => {
    const cone = new THREE.Mesh(coneGeo.clone(), coneMat);
    cone.position.set(cx, cy, cz);
    group.add(cone);
  });

  return group;
}

function createPrimitiveUnit(
  primitive: MeshPrimitiveType,
  primaryMat: THREE.Material,
  accentMat: THREE.Material,
  modifiers: ModifierConfig,
  maxAnisotropy: number,
  matConfig: MaterialConfig
): THREE.Object3D {
  const subdiv = Math.max(0, Math.min(2, modifiers.subdivision));
  const segs = 16 + subdiv * 16;

  if (primitive === 'suzanne') {
    return buildSuzanneUnit(
      primaryMat,
      accentMat,
      subdiv,
      modifiers.twist,
      modifiers.taper ?? 0,
      modifiers.bend ?? 0
    );
  }
  if (primitive === 'cow') {
    return buildCowUnit(primaryMat, accentMat, subdiv);
  }
  if (primitive === 'police_car') {
    return buildPoliceCarUnit(primaryMat, accentMat, subdiv);
  }
  if (primitive === 'highway') {
    return buildHighwayUnit(primaryMat, accentMat, subdiv);
  }
  if (primitive === 'turntable') {
    return buildTurntableUnit(primaryMat, accentMat, subdiv, maxAnisotropy);
  }
  if (primitive === 'point_light' || primitive === 'spot_light') {
    return buildLightUnit(primitive, matConfig);
  }

  let geometry: THREE.BufferGeometry;
  switch (primitive) {
    case 'cube': {
      if (modifiers.bevel > 0.005) {
        geometry = createRoundedBoxGeometry(1.4, modifiers.bevel, subdiv + 2);
      } else {
        const s = 1 + subdiv * 4;
        geometry = new THREE.BoxGeometry(1.4, 1.4, 1.4, s, s, s);
      }
      break;
    }
    case 'uv_sphere':
      geometry = new THREE.SphereGeometry(0.85, segs, Math.max(12, Math.floor(segs * 0.75)));
      break;
    case 'ico_sphere':
      geometry = new THREE.IcosahedronGeometry(0.85, subdiv);
      break;
    case 'cylinder':
      geometry = new THREE.CylinderGeometry(0.7, 0.7, 1.5, segs, 1 + subdiv * 4);
      break;
    case 'cone':
      geometry = new THREE.ConeGeometry(0.8, 1.6, segs, 1 + subdiv * 4);
      break;
    case 'torus':
      geometry = new THREE.TorusGeometry(0.75, 0.28, 14 + subdiv * 10, segs);
      break;
    case 'torus_knot':
      geometry = new THREE.TorusKnotGeometry(0.62, 0.2, 64 + subdiv * 48, 12 + subdiv * 8);
      break;
    case 'capsule':
      geometry = new THREE.CapsuleGeometry(0.45, 0.85, 8 + subdiv * 6, segs);
      break;
    case 'gem':
      geometry = new THREE.OctahedronGeometry(0.85, subdiv);
      break;
    case 'plane':
      geometry = new THREE.PlaneGeometry(2.2, 2.2, 1 + subdiv * 6, 1 + subdiv * 6);
      geometry.rotateX(-Math.PI / 2);
      break;
    default:
      geometry = new THREE.BoxGeometry(1.4, 1.4, 1.4);
  }

  applyDeforms(geometry, modifiers.twist, modifiers.taper ?? 0, modifiers.bend ?? 0);
  return new THREE.Mesh(geometry, primaryMat);
}

export function buildProceduralObjectGroup(
  primitive: MeshPrimitiveType,
  primaryMat: THREE.Material,
  accentMat: THREE.Material,
  modifiers: ModifierConfig,
  maxAnisotropy: number,
  matConfig: MaterialConfig,
  importedAssetKey?: string,
  sculptPositions?: Record<number, number[]>
): THREE.Group {
  const root = new THREE.Group();
  const isLight = primitive === 'point_light' || primitive === 'spot_light';
  const count = isLight ? 1 : Math.max(1, Math.min(5, modifiers.arrayCount));

  for (let i = 0; i < count; i++) {
    const unit =
      primitive === 'imported' && importedAssetKey
        ? cloneImportedAsset(importedAssetKey, primaryMat)
        : createPrimitiveUnit(
            primitive,
            primaryMat,
            accentMat,
            modifiers,
            maxAnisotropy,
            matConfig
          );
    if (modifiers.arrayRadial && count > 1) {
      const angle = (i / count) * Math.PI * 2;
      const radius = modifiers.arrayOffset;
      unit.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
      unit.rotation.y = -angle;
    } else {
      unit.position.x = (i - (count - 1) * 0.5) * modifiers.arrayOffset;
    }
    root.add(unit);

    if (modifiers.mirrorX && !isLight && !modifiers.arrayRadial) {
      const mirrored =
        primitive === 'imported' && importedAssetKey
          ? cloneImportedAsset(importedAssetKey, primaryMat)
          : createPrimitiveUnit(
              primitive,
              primaryMat,
              accentMat,
              modifiers,
              maxAnisotropy,
              matConfig
            );
      mirrored.position.x = -unit.position.x + (count === 1 ? 1.8 : 0);
      mirrored.scale.x = -1;
      root.add(mirrored);
    }
  }

  // Ground object flush on local Y = 0 (skip lights and ground plane)
  root.updateMatrixWorld(true);
  _box.setFromObject(root);
  if (isFinite(_box.min.y) && primitive !== 'plane' && !isLight) {
    _box.getCenter(_vec);
    root.children.forEach((child) => {
      child.position.y -= _box.min.y;
    });
  }

  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      if (!mesh.userData.isHelper) {
        mesh.castShadow = primitive !== 'plane' && primitive !== 'highway';
        mesh.receiveShadow = true;
      }
    }
  });

  if (sculptPositions) {
    applySavedSculptPositions(root, sculptPositions);
  }

  return root;
}

export function disposeObjectHierarchy(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.geometry?.dispose();
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material?.dispose();
      }
    }
  });
}

export function computeSceneStats(
  objects: THREE.Object3D[],
  selectedObject?: THREE.Object3D | null
): SceneStats {
  let vertices = 0;
  let triangles = 0;
  objects.forEach((obj) => {
    if (!obj.visible) return;
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh && !child.userData.isHelper) {
        const geo = (child as THREE.Mesh).geometry;
        if (geo && geo.attributes.position) {
          vertices += geo.attributes.position.count;
          triangles += geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3;
        }
      }
    });
  });

  let selectedDimensions: [number, number, number] | undefined;
  if (selectedObject && selectedObject.visible) {
    selectedObject.updateMatrixWorld(true);
    _box.setFromObject(selectedObject);
    if (!_box.isEmpty()) {
      _box.getSize(_vec);
      selectedDimensions = [
        Number(_vec.x.toFixed(2)),
        Number(_vec.y.toFixed(2)),
        Number(_vec.z.toFixed(2)),
      ];
    }
  }

  return {
    objects: objects.length,
    vertices,
    triangles: Math.round(triangles),
    selectedDimensions,
  };
}
