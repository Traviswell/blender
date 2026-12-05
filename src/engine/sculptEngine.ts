import * as THREE from 'three';
import { SculptSettings } from '../types/scene';

const _localHit = new THREE.Vector3();
const _localNormal = new THREE.Vector3();
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _diff = new THREE.Vector3();
const _centroid = new THREE.Vector3();
const _invMat = new THREE.Matrix4();
const _normalMat = new THREE.Matrix3();
const _worldScale = new THREE.Vector3();

const _groupInv = new THREE.Matrix4();
const _groupNormalMat = new THREE.Matrix3();
const _mirrorPoint = new THREE.Vector3();
const _mirrorNormal = new THREE.Vector3();
const _worldSphere = new THREE.Sphere();

export function applySculptStrokeToMesh(
  mesh: THREE.Mesh,
  worldHitPoint: THREE.Vector3,
  worldHitNormal: THREE.Vector3,
  settings: SculptSettings
): boolean {
  const geo = mesh.geometry;
  const posAttr = geo.attributes.position;
  if (!posAttr) return false;

  // Quick world-space bounding sphere check so symmetry across multi-mesh objects stays fast
  mesh.updateMatrixWorld(true);
  if (!geo.boundingSphere) geo.computeBoundingSphere();
  if (geo.boundingSphere) {
    _worldSphere.copy(geo.boundingSphere).applyMatrix4(mesh.matrixWorld);
    if (_worldSphere.distanceToPoint(worldHitPoint) > settings.radius + 0.05) {
      return false;
    }
  }

  // Convert world hit point & normal into mesh local coordinates
  _invMat.copy(mesh.matrixWorld).invert();
  _localHit.copy(worldHitPoint).applyMatrix4(_invMat);

  _normalMat.getNormalMatrix(_invMat);
  _localNormal.copy(worldHitNormal).applyMatrix3(_normalMat).normalize();

  mesh.getWorldScale(_worldScale);
  const avgScale = Math.max(
    0.05,
    (Math.abs(_worldScale.x) + Math.abs(_worldScale.y) + Math.abs(_worldScale.z)) / 3
  );
  const localRadius = settings.radius / avgScale;
  const radiusSq = localRadius * localRadius;
  const sign = settings.invert ? -1 : 1;
  const stepStrength = (settings.strength * 0.14 * sign) / avgScale;

  let normAttr = geo.attributes.normal;
  if (!normAttr) {
    geo.computeVertexNormals();
    normAttr = geo.attributes.normal;
  }

  const affectedIndices: number[] = [];
  const falloffs: number[] = [];

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);

    const dx = vx - _localHit.x;
    const dy = vy - _localHit.y;
    const dz = vz - _localHit.z;
    const distSq = dx * dx + dy * dy + dz * dz;

    if (distSq < radiusSq) {
      const dist = Math.sqrt(distSq);
      const t = dist / localRadius;
      const falloff = Math.cos(t * Math.PI * 0.5);
      affectedIndices.push(i);
      falloffs.push(falloff * falloff);
    }
  }

  if (affectedIndices.length === 0) return false;

  if (settings.brush === 'smooth') {
    _centroid.set(0, 0, 0);
    for (let k = 0; k < affectedIndices.length; k++) {
      const idx = affectedIndices[k];
      _centroid.x += posAttr.getX(idx);
      _centroid.y += posAttr.getY(idx);
      _centroid.z += posAttr.getZ(idx);
    }
    _centroid.divideScalar(affectedIndices.length);

    const smoothAmt = Math.min(0.45, settings.strength * 0.85);
    for (let k = 0; k < affectedIndices.length; k++) {
      const idx = affectedIndices[k];
      const w = falloffs[k] * smoothAmt;
      const vx = posAttr.getX(idx);
      const vy = posAttr.getY(idx);
      const vz = posAttr.getZ(idx);
      posAttr.setXYZ(
        idx,
        vx + (_centroid.x - vx) * w,
        vy + (_centroid.y - vy) * w,
        vz + (_centroid.z - vz) * w
      );
    }
  } else if (settings.brush === 'flatten') {
    const planeMix = Math.min(0.75, settings.strength * 1.15);
    for (let k = 0; k < affectedIndices.length; k++) {
      const idx = affectedIndices[k];
      const w = falloffs[k] * planeMix;
      _v.set(posAttr.getX(idx), posAttr.getY(idx), posAttr.getZ(idx));
      _diff.subVectors(_v, _localHit);
      const planeDist = _diff.dot(_localNormal);
      _v.addScaledVector(_localNormal, -planeDist * w);
      posAttr.setXYZ(idx, _v.x, _v.y, _v.z);
    }
  } else {
    for (let k = 0; k < affectedIndices.length; k++) {
      const idx = affectedIndices[k];
      const f = falloffs[k];
      _v.set(posAttr.getX(idx), posAttr.getY(idx), posAttr.getZ(idx));

      if (settings.brush === 'draw') {
        _v.addScaledVector(_localNormal, stepStrength * f);
      } else if (settings.brush === 'inflate') {
        _n.set(normAttr.getX(idx), normAttr.getY(idx), normAttr.getZ(idx)).normalize();
        _v.addScaledVector(_n, stepStrength * f);
      } else if (settings.brush === 'pinch') {
        _n.subVectors(_localHit, _v);
        _v.addScaledVector(_n, Math.min(0.45, settings.strength * 0.5 * f) * sign);
      } else if (settings.brush === 'crease') {
        // Pinch toward brush center + carve sharp groove along local normal
        _n.subVectors(_localHit, _v);
        _v.addScaledVector(_n, Math.min(0.4, settings.strength * 0.45 * f));
        _v.addScaledVector(_localNormal, -stepStrength * 1.15 * f);
      }

      posAttr.setXYZ(idx, _v.x, _v.y, _v.z);
    }
  }

  posAttr.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return true;
}

export function computeMirroredWorldHit(
  group: THREE.Group,
  worldHitPoint: THREE.Vector3,
  worldHitNormal: THREE.Vector3,
  outPoint: THREE.Vector3,
  outNormal: THREE.Vector3
): void {
  group.updateMatrixWorld(true);
  _groupInv.copy(group.matrixWorld).invert();

  outPoint.copy(worldHitPoint).applyMatrix4(_groupInv);
  outPoint.x = -outPoint.x;
  outPoint.applyMatrix4(group.matrixWorld);

  _groupNormalMat.getNormalMatrix(_groupInv);
  outNormal.copy(worldHitNormal).applyMatrix3(_groupNormalMat);
  outNormal.x = -outNormal.x;
  _groupNormalMat.getNormalMatrix(group.matrixWorld);
  outNormal.applyMatrix3(_groupNormalMat).normalize();
}

export function applySculptStrokeToGroup(
  group: THREE.Group,
  worldHitPoint: THREE.Vector3,
  worldHitNormal: THREE.Vector3,
  settings: SculptSettings
): boolean {
  let anyChanged = false;

  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh && !child.userData.isHelper) {
      if (applySculptStrokeToMesh(child as THREE.Mesh, worldHitPoint, worldHitNormal, settings)) {
        anyChanged = true;
      }
    }
  });

  if (settings.symmetryX) {
    computeMirroredWorldHit(group, worldHitPoint, worldHitNormal, _mirrorPoint, _mirrorNormal);
    if (_mirrorPoint.distanceToSquared(worldHitPoint) > 1e-4) {
      group.traverse((child) => {
        if ((child as THREE.Mesh).isMesh && !child.userData.isHelper) {
          if (applySculptStrokeToMesh(child as THREE.Mesh, _mirrorPoint, _mirrorNormal, settings)) {
            anyChanged = true;
          }
        }
      });
    }
  }

  return anyChanged;
}

export function extractSculptPositions(group: THREE.Group): Record<number, number[]> {
  const result: Record<number, number[]> = {};
  let meshIdx = 0;
  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh && !child.userData.isHelper) {
      const pos = (child as THREE.Mesh).geometry.attributes.position;
      if (pos) {
        result[meshIdx] = Array.from(pos.array as Float32Array);
      }
      meshIdx++;
    }
  });
  return result;
}

export function applySavedSculptPositions(
  group: THREE.Group,
  sculptPositions?: Record<number, number[]>
): void {
  if (!sculptPositions) return;
  let meshIdx = 0;
  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh && !child.userData.isHelper) {
      const saved = sculptPositions[meshIdx];
      const geo = (child as THREE.Mesh).geometry;
      const pos = geo.attributes.position;
      if (saved && pos && saved.length === pos.array.length) {
        (pos.array as Float32Array).set(saved);
        pos.needsUpdate = true;
        geo.computeVertexNormals();
        geo.computeBoundingBox();
        geo.computeBoundingSphere();
      }
      meshIdx++;
    }
  });
}
