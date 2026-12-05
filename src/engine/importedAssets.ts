import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';

const importedRegistry = new Map<string, THREE.Group>();

export function getImportedAsset(key: string): THREE.Group | undefined {
  return importedRegistry.get(key);
}

export function cloneImportedAsset(
  key: string,
  overrideMaterial: THREE.Material
): THREE.Group {
  const source = importedRegistry.get(key);
  if (!source) {
    const fallback = new THREE.Group();
    fallback.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), overrideMaterial));
    return fallback;
  }
  const cloned = source.clone(true);
  cloned.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.geometry = mesh.geometry.clone();
      mesh.material = overrideMaterial;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });
  return cloned;
}

function normalizeAndGroundGroup(group: THREE.Group): THREE.Group {
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scaleFactor = 1.8 / maxDim;

  const wrapper = new THREE.Group();
  group.position.set(-center.x, -box.min.y, -center.z);
  const scaled = new THREE.Group();
  scaled.add(group);
  scaled.scale.setScalar(scaleFactor);
  wrapper.add(scaled);

  wrapper.updateMatrixWorld(true);
  return wrapper;
}

export async function importModelFile(file: File): Promise<{ key: string; name: string }> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const key = `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const cleanName = file.name.replace(/\.[^/.]+$/, '');

  if (ext === 'glb' || ext === 'gltf') {
    const buffer = await file.arrayBuffer();
    const loader = new GLTFLoader();
    const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
      loader.parse(buffer, '', resolve, reject);
    });
    const normalized = normalizeAndGroundGroup(gltf.scene);
    importedRegistry.set(key, normalized);
    return { key, name: cleanName };
  }

  if (ext === 'obj') {
    const text = await file.text();
    const loader = new OBJLoader();
    const obj = loader.parse(text);
    const normalized = normalizeAndGroundGroup(obj);
    importedRegistry.set(key, normalized);
    return { key, name: cleanName };
  }

  if (ext === 'stl') {
    const buffer = await file.arrayBuffer();
    const loader = new STLLoader();
    const geometry = loader.parse(buffer);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial());
    const group = new THREE.Group();
    group.add(mesh);
    const normalized = normalizeAndGroundGroup(group);
    importedRegistry.set(key, normalized);
    return { key, name: cleanName };
  }

  throw new Error(`Unsupported 3D format: .${ext}`);
}
