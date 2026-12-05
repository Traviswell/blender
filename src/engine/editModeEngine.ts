import * as THREE from 'three';

export interface VertexSelection {
  meshIndex: number;
  vertexIndices: number[]; // All welded vertices sharing that exact coordinate
}

export type MeshEditOp =
  | 'extrude_normal'
  | 'noise'
  | 'spherize'
  | 'snap_grid'
  | 'smooth_mesh';

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _n = new THREE.Vector3();
const _anchor = new THREE.Vector3();
const _worldPos = new THREE.Vector3();

export function buildVertexHandleOverlay(group: THREE.Group): THREE.Points {
  const positions: number[] = [];
  group.updateMatrixWorld(true);

  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh && !child.userData.isHelper) {
      const mesh = child as THREE.Mesh;
      const pos = mesh.geometry.attributes.position;
      if (!pos) return;
      for (let i = 0; i < pos.count; i++) {
        _worldPos.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(mesh.matrixWorld);
        positions.push(_worldPos.x, _worldPos.y, _worldPos.z);
      }
    }
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xfbbf24,
    size: 0.08,
    sizeAttenuation: true,
    depthTest: false,
    transparent: true,
    opacity: 0.9,
  });
  const pts = new THREE.Points(geo, mat);
  pts.renderOrder = 25;
  pts.name = '__edit_vertex_handles__';
  return pts;
}

export function findWeldedVerticesAtPoint(
  group: THREE.Group,
  worldPoint: THREE.Vector3,
  threshold = 0.22
): VertexSelection | null {
  group.updateMatrixWorld(true);
  let bestDist = Infinity;
  let bestMeshIdx = -1;
  const bestLocalPos = new THREE.Vector3();

  let meshIdx = 0;
  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh && !child.userData.isHelper) {
      const mesh = child as THREE.Mesh;
      const pos = mesh.geometry.attributes.position;
      if (pos) {
        for (let i = 0; i < pos.count; i++) {
          _v.set(pos.getX(i), pos.getY(i), pos.getZ(i));
          _worldPos.copy(_v).applyMatrix4(mesh.matrixWorld);
          const d = _worldPos.distanceTo(worldPoint);
          if (d < bestDist && d <= threshold) {
            bestDist = d;
            bestMeshIdx = meshIdx;
            bestLocalPos.copy(_v);
          }
        }
      }
      meshIdx++;
    }
  });

  if (bestMeshIdx < 0) return null;

  // Collect all coincident vertices in the same mesh (so box corners stay welded)
  const vertexIndices: number[] = [];
  let idx = 0;
  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh && !child.userData.isHelper) {
      if (idx === bestMeshIdx) {
        const pos = (child as THREE.Mesh).geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          _v2.set(pos.getX(i), pos.getY(i), pos.getZ(i));
          if (_v2.distanceTo(bestLocalPos) < 0.002) {
            vertexIndices.push(i);
          }
        }
      }
      idx++;
    }
  });

  return { meshIndex: bestMeshIdx, vertexIndices };
}

export function getVertexSelectionWorldPosition(
  group: THREE.Group,
  sel: VertexSelection
): THREE.Vector3 | null {
  group.updateMatrixWorld(true);
  let idx = 0;
  let out: THREE.Vector3 | null = null;
  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh && !child.userData.isHelper) {
      if (idx === sel.meshIndex && sel.vertexIndices.length > 0) {
        const mesh = child as THREE.Mesh;
        const pos = mesh.geometry.attributes.position;
        const vi = sel.vertexIndices[0];
        out = new THREE.Vector3(pos.getX(vi), pos.getY(vi), pos.getZ(vi)).applyMatrix4(
          mesh.matrixWorld
        );
      }
      idx++;
    }
  });
  return out;
}

export function translateSelectedVertices(
  group: THREE.Group,
  sel: VertexSelection,
  deltaLocalOrWorld: THREE.Vector3,
  isWorldDelta = true,
  proportionalRadius = 0
): void {
  let idx = 0;
  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh && !child.userData.isHelper) {
      if (idx === sel.meshIndex && sel.vertexIndices.length > 0) {
        const mesh = child as THREE.Mesh;
        const geo = mesh.geometry;
        const pos = geo.attributes.position;
        let localDelta = deltaLocalOrWorld.clone();
        const ws = new THREE.Vector3(1, 1, 1);
        if (isWorldDelta) {
          mesh.getWorldScale(ws);
          localDelta.set(
            deltaLocalOrWorld.x / Math.max(0.01, Math.abs(ws.x)),
            deltaLocalOrWorld.y / Math.max(0.01, Math.abs(ws.y)),
            deltaLocalOrWorld.z / Math.max(0.01, Math.abs(ws.z))
          );
        }

        if (proportionalRadius > 0.01) {
          const anchorIdx = sel.vertexIndices[0];
          _anchor.set(pos.getX(anchorIdx), pos.getY(anchorIdx), pos.getZ(anchorIdx));
          const avgScale = Math.max(0.05, (Math.abs(ws.x) + Math.abs(ws.y) + Math.abs(ws.z)) / 3);
          const localRad = proportionalRadius / avgScale;
          const radSq = localRad * localRad;

          for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const y = pos.getY(i);
            const z = pos.getZ(i);
            const dx = x - _anchor.x;
            const dy = y - _anchor.y;
            const dz = z - _anchor.z;
            const distSq = dx * dx + dy * dy + dz * dz;
            if (distSq < radSq) {
              const t = Math.sqrt(distSq) / localRad;
              const f = Math.cos(t * Math.PI * 0.5);
              const w = f * f;
              pos.setXYZ(i, x + localDelta.x * w, y + localDelta.y * w, z + localDelta.z * w);
            }
          }
        } else {
          for (const vi of sel.vertexIndices) {
            pos.setXYZ(
              vi,
              pos.getX(vi) + localDelta.x,
              pos.getY(vi) + localDelta.y,
              pos.getZ(vi) + localDelta.z
            );
          }
        }
        pos.needsUpdate = true;
        geo.computeVertexNormals();
        geo.computeBoundingBox();
        geo.computeBoundingSphere();
      }
      idx++;
    }
  });
}

export function applyMeshEditOperation(
  group: THREE.Group,
  op: MeshEditOp,
  amount: number,
  selection: VertexSelection | null
): void {
  let idx = 0;
  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh && !child.userData.isHelper) {
      const mesh = child as THREE.Mesh;
      const geo = mesh.geometry;
      const pos = geo.attributes.position;
      if (!pos) {
        idx++;
        return;
      }
      if (!geo.attributes.normal) {
        geo.computeVertexNormals();
      }
      const norm = geo.attributes.normal;

      const targetIndices =
        selection && selection.meshIndex === idx
          ? selection.vertexIndices
          : Array.from({ length: pos.count }, (_, i) => i);

      if (op === 'extrude_normal') {
        _n.set(0, 0, 0);
        for (const vi of targetIndices) {
          _n.x += norm.getX(vi);
          _n.y += norm.getY(vi);
          _n.z += norm.getZ(vi);
        }
        if (selection) {
          _n.normalize();
          for (const vi of targetIndices) {
            pos.setXYZ(
              vi,
              pos.getX(vi) + _n.x * amount,
              pos.getY(vi) + _n.y * amount,
              pos.getZ(vi) + _n.z * amount
            );
          }
        } else {
          for (const vi of targetIndices) {
            pos.setXYZ(
              vi,
              pos.getX(vi) + norm.getX(vi) * amount,
              pos.getY(vi) + norm.getY(vi) * amount,
              pos.getZ(vi) + norm.getZ(vi) * amount
            );
          }
        }
      } else if (op === 'noise') {
        for (const vi of targetIndices) {
          const x = pos.getX(vi);
          const y = pos.getY(vi);
          const z = pos.getZ(vi);
          const n = Math.sin(x * 7.1 + y * 5.3 + z * 9.7) * amount;
          pos.setXYZ(
            vi,
            x + norm.getX(vi) * n,
            y + norm.getY(vi) * n,
            z + norm.getZ(vi) * n
          );
        }
      } else if (op === 'spherize') {
        for (const vi of targetIndices) {
          _v.set(pos.getX(vi), pos.getY(vi), pos.getZ(vi));
          const len = _v.length();
          if (len > 0.001) {
            _v2.copy(_v).normalize().multiplyScalar(0.85);
            _v.lerp(_v2, Math.min(1, Math.abs(amount)));
            pos.setXYZ(vi, _v.x, _v.y, _v.z);
          }
        }
      } else if (op === 'snap_grid') {
        const step = Math.max(0.05, amount);
        for (const vi of targetIndices) {
          pos.setXYZ(
            vi,
            Math.round(pos.getX(vi) / step) * step,
            Math.round(pos.getY(vi) / step) * step,
            Math.round(pos.getZ(vi) / step) * step
          );
        }
      } else if (op === 'smooth_mesh') {
        const indexAttr = geo.index;
        const adj: Array<Set<number>> = Array.from({ length: pos.count }, () => new Set<number>());
        if (indexAttr) {
          for (let t = 0; t + 2 < indexAttr.count; t += 3) {
            const a = indexAttr.getX(t);
            const b = indexAttr.getX(t + 1);
            const c = indexAttr.getX(t + 2);
            adj[a].add(b).add(c);
            adj[b].add(a).add(c);
            adj[c].add(a).add(b);
          }
        } else {
          for (let t = 0; t + 2 < pos.count; t += 3) {
            adj[t].add(t + 1).add(t + 2);
            adj[t + 1].add(t).add(t + 2);
            adj[t + 2].add(t).add(t + 1);
          }
        }
        const mix = Math.min(0.85, Math.max(0.05, amount));
        const nextCoords = new Float32Array(pos.count * 3);
        for (let i = 0; i < pos.count; i++) {
          nextCoords[i * 3] = pos.getX(i);
          nextCoords[i * 3 + 1] = pos.getY(i);
          nextCoords[i * 3 + 2] = pos.getZ(i);
        }
        for (const vi of targetIndices) {
          const neighbors = adj[vi];
          if (neighbors.size === 0) continue;
          let sx = 0;
          let sy = 0;
          let sz = 0;
          neighbors.forEach((ni) => {
            sx += pos.getX(ni);
            sy += pos.getY(ni);
            sz += pos.getZ(ni);
          });
          const inv = 1 / neighbors.size;
          nextCoords[vi * 3] = pos.getX(vi) + (sx * inv - pos.getX(vi)) * mix;
          nextCoords[vi * 3 + 1] = pos.getY(vi) + (sy * inv - pos.getY(vi)) * mix;
          nextCoords[vi * 3 + 2] = pos.getZ(vi) + (sz * inv - pos.getZ(vi)) * mix;
        }
        for (const vi of targetIndices) {
          pos.setXYZ(vi, nextCoords[vi * 3], nextCoords[vi * 3 + 1], nextCoords[vi * 3 + 2]);
        }
      }

      pos.needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      idx++;
    }
  });
}
