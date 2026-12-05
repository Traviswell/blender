import * as THREE from 'three';
import { ProceduralTextureType } from '../types/scene';

interface TexturePair {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

const textureCache = new Map<string, TexturePair>();

function createCanvasPair(
  type: Exclude<ProceduralTextureType, 'none'>,
  maxAnisotropy: number
): TexturePair {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  if (type === 'checker') {
    const cells = 8;
    const step = size / cells;
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        const even = (x + y) % 2 === 0;
        cCtx.fillStyle = even ? '#f4f4f5' : '#52525b';
        cCtx.fillRect(x * step, y * step, step, step);
        bCtx.fillStyle = even ? '#d4d4d4' : '#666666';
        bCtx.fillRect(x * step, y * step, step, step);
      }
    }
  } else if (type === 'brushed') {
    cCtx.fillStyle = '#e4e4e7';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y++) {
      const lum = 195 + Math.floor(Math.sin(y * 1.7) * 18 + ((y * 37) % 28));
      cCtx.fillStyle = `rgb(${lum},${lum},${lum})`;
      cCtx.fillRect(0, y, size, 1);

      const bLum = 100 + ((y * 53) % 60);
      bCtx.fillStyle = `rgb(${bLum},${bLum},${bLum})`;
      bCtx.fillRect(0, y, size, 1);
    }
  } else if (type === 'carbon') {
    cCtx.fillStyle = '#27272a';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#404040';
    bCtx.fillRect(0, 0, size, size);
    const tile = 16;
    for (let y = 0; y < size; y += tile) {
      for (let x = 0; x < size; x += tile) {
        const diag = ((x + y) / tile) % 2 === 0;
        cCtx.fillStyle = diag ? '#52525b' : '#2e2e34';
        cCtx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
        bCtx.fillStyle = diag ? '#d0d0d0' : '#707070';
        bCtx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
      }
    }
  } else if (type === 'stone') {
    cCtx.fillStyle = '#d4d4d8';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 1800; i++) {
      const px = (i * 73) % size;
      const py = (i * 137) % size;
      const sz = 2 + (i % 5);
      const v = 165 + ((i * 29) % 75);
      cCtx.fillStyle = `rgb(${v},${v},${v})`;
      cCtx.fillRect(px, py, sz, sz);
      const bv = 70 + ((i * 41) % 140);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(px, py, sz, sz);
    }
  } else if (type === 'wood') {
    cCtx.fillStyle = '#d6b48c';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x += 4) {
        const ring = Math.sin(x * 0.08 + Math.sin(y * 0.05) * 2.5);
        const shade = Math.floor(175 + ring * 38);
        cCtx.fillStyle = `rgb(${shade},${Math.floor(shade * 0.8)},${Math.floor(shade * 0.6)})`;
        cCtx.fillRect(x, y, 4, 1);
        const bShade = Math.floor(128 + ring * 55);
        bCtx.fillStyle = `rgb(${bShade},${bShade},${bShade})`;
        bCtx.fillRect(x, y, 4, 1);
      }
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function getProceduralTexturePair(
  type: ProceduralTextureType,
  repeat: number,
  maxAnisotropy: number
): TexturePair | null {
  if (type === 'none') return null;
  const key = `${type}:${repeat}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const base = createCanvasPair(type, maxAnisotropy);
  const map = base.map.clone();
  map.needsUpdate = true;
  map.repeat.set(repeat, repeat);

  const bumpMap = base.bumpMap.clone();
  bumpMap.needsUpdate = true;
  bumpMap.repeat.set(repeat, repeat);

  base.map.dispose();
  base.bumpMap.dispose();

  const pair = { map, bumpMap };
  textureCache.set(key, pair);
  return pair;
}
