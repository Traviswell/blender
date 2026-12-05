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
        mesh.castShadow = primitive !== 'plane';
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
