import * as THREE from 'three';
import { MaterialConfig, ShadingMode } from '../types/scene';
import { getProceduralTexturePair } from './proceduralTextures';

let cachedMatcapTex: THREE.CanvasTexture | null = null;

function getClayMatcapTexture(): THREE.CanvasTexture {
  if (cachedMatcapTex) return cachedMatcapTex;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#2a1612';
    ctx.fillRect(0, 0, size, size);

    const baseGrad = ctx.createRadialGradient(
      size * 0.38,
      size * 0.34,
      size * 0.04,
      size * 0.5,
      size * 0.5,
      size * 0.52
    );
    baseGrad.addColorStop(0.0, '#f5c7a9');
    baseGrad.addColorStop(0.32, '#c86f4b');
    baseGrad.addColorStop(0.75, '#7c3624');
    baseGrad.addColorStop(1.0, '#2d130e');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);

    // Subtle cool studio rim highlight on bottom-right edge
    const rimGrad = ctx.createRadialGradient(
      size * 0.78,
      size * 0.74,
      size * 0.02,
      size * 0.65,
      size * 0.65,
      size * 0.45
    );
    rimGrad.addColorStop(0.0, 'rgba(186, 220, 255, 0.35)');
    rimGrad.addColorStop(0.5, 'rgba(148, 190, 235, 0.08)');
    rimGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rimGrad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedMatcapTex = tex;
  return tex;
}

export function createObjectMaterials(
  config: MaterialConfig,
  shadingMode: ShadingMode,
  isSelected: boolean,
  isSoftwareGl: boolean,
  maxAnisotropy: number
): { primary: THREE.Material; accent: THREE.Material } {
  if (shadingMode === 'wireframe') {
    const wireColor = isSelected ? 0xe87d0d : 0xa1a1aa;
    const primary = new THREE.MeshBasicMaterial({
      color: wireColor,
      wireframe: true,
    });
    const accent = new THREE.MeshBasicMaterial({
      color: isSelected ? 0xfbbf24 : 0x71717a,
      wireframe: true,
    });
    return { primary, accent };
  }

  if (shadingMode === 'solid') {
    const primary = new THREE.MeshStandardMaterial({
      color: isSelected ? 0xb4b8c2 : 0x9398a3,
      roughness: 0.56,
      metalness: 0.08,
      flatShading: config.flatShading,
    });
    const accent = new THREE.MeshStandardMaterial({
      color: 0x3f434a,
      roughness: 0.25,
      metalness: 0.35,
      flatShading: config.flatShading,
    });
    return { primary, accent };
  }

  if (shadingMode === 'matcap') {
    const matcap = getClayMatcapTexture();
    const primary = new THREE.MeshMatcapMaterial({
      matcap,
      color: isSelected ? 0xffffff : 0xd8d0ca,
      flatShading: config.flatShading,
    });
    const accent = new THREE.MeshMatcapMaterial({
      matcap,
      color: 0x8b7e78,
      flatShading: config.flatShading,
    });
    return { primary, accent };
  }

  const texPair = getProceduralTexturePair(
    config.textureType ?? 'none',
    config.textureRepeat ?? 2,
    maxAnisotropy
  );

  const trans = config.transmission ?? 0;
  const isTransmissive = trans > 0.05;

  // Material Preview & Rendered modes (Full PBR Physical)
  const primary = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(config.color),
    metalness: config.metalness,
    roughness: config.roughness,
    clearcoat: config.clearcoat,
    clearcoatRoughness: 0.12,
    transmission: isSoftwareGl ? 0 : trans,
    transparent: isSoftwareGl && isTransmissive,
    opacity: isSoftwareGl && isTransmissive ? Math.max(0.28, 1 - trans * 0.65) : 1.0,
    ior: config.ior ?? 1.5,
    thickness: isTransmissive ? 1.2 : 0,
    emissive: new THREE.Color(config.emissive),
    emissiveIntensity: config.emissiveIntensity,
    flatShading: config.flatShading,
    wireframe: config.wireframeOverlay,
    map: texPair?.map ?? null,
    bumpMap: texPair?.bumpMap ?? null,
    bumpScale: texPair ? config.bumpScale ?? 0.02 : 0,
    envMapIntensity: shadingMode === 'rendered' ? 1.25 : 1.0,
  });

  // Complementary accent material with >= 0.25 roughness delta
  const accentRoughness =
    config.roughness > 0.5
      ? Math.max(0.08, config.roughness - 0.35)
      : Math.min(0.92, config.roughness + 0.35);
  const accent = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#27272a'),
    metalness: config.metalness > 0.5 ? 0.2 : 0.78,
    roughness: accentRoughness,
    clearcoat: 0.6,
    flatShading: config.flatShading,
    wireframe: config.wireframeOverlay,
  });

  return { primary, accent };
}

export function createStudioGridPlane(maxAnisotropy: number): THREE.Mesh {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1.5;
    const step = size / 8;
    for (let i = 0; i <= 8; i++) {
      const p = i * step;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, size, size);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(24, 24);
  texture.anisotropy = maxAnisotropy;

  const geo = new THREE.PlaneGeometry(48, 48);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.002;
  mesh.name = '__studio_grid__';
  return mesh;
}

export function createContactShadowPlane(): THREE.Mesh {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 126);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.18)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const geo = new THREE.PlaneGeometry(8, 8);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.7,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.001;
  mesh.name = '__contact_shadow__';
  return mesh;
}
