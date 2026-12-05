import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type {
  AnimationClipDocument,
  AnimationClipTrack,
  AnimationEasing,
  SceneObjectData,
  ShadingMode,
  TimelineState,
  WorldSettings,
} from '../types/scene';

export interface CloudSceneRecord {
  id: string;
  ownerId: string;
  title: string;
  selectedId: string;
  shadingMode: ShadingMode;
  timeline: TimelineState;
  world: WorldSettings;
  objects: SceneObjectData[];
  updatedAtMs: number;
}

export interface CloudAnimationRecord {
  id: string;
  ownerId: string;
  name: string;
  fps: number;
  totalFrames: number;
  easing: AnimationEasing;
  tracks: AnimationClipTrack[];
  updatedAtMs: number;
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

export function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned.length > 0 ? cleaned : `item-${Date.now()}`;
}

export async function upsertUserProfile(user: User): Promise<void> {
  if (!user.emailVerified || !user.email) return;
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const displayName = (user.displayName?.trim() || user.email.split('@')[0] || 'Creator').slice(
    0,
    80
  );
  const email = user.email.trim().slice(0, 254);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        email,
        displayName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadCloudScenes(uid: string): Promise<CloudSceneRecord[]> {
  if (!uid || !auth.currentUser?.emailVerified) return [];
  const collectionPath = 'scenes';
  try {
    const q = query(
      collection(db, collectionPath),
      where('ownerId', '==', uid),
      limit(20)
    );
    const snap = await getDocs(q);
    const records: CloudSceneRecord[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const updatedTs = data.updatedAt as { toMillis?: () => number } | undefined;
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        title: String(data.title ?? 'Untitled Scene'),
        selectedId: String(data.selectedId ?? ''),
        shadingMode: (data.shadingMode as ShadingMode) ?? 'material',
        timeline: data.timeline as TimelineState,
        world: data.world as WorldSettings,
        objects: Array.isArray(data.objects) ? (data.objects as SceneObjectData[]) : [],
        updatedAtMs: typeof updatedTs?.toMillis === 'function' ? updatedTs.toMillis() : Date.now(),
      };
    });
    return records.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionPath);
  }
}

export async function saveCloudScene(
  uid: string,
  sceneId: string,
  payload: {
    title: string;
    selectedId: string | null;
    shadingMode: ShadingMode;
    timeline: TimelineState;
    world: WorldSettings;
    objects: SceneObjectData[];
  }
): Promise<string> {
  if (!uid || !auth.currentUser?.emailVerified) {
    throw new Error('Verified sign-in required to save cloud scenes.');
  }
  const safeId = sanitizeDocId(sceneId);
  const path = `scenes/${safeId}`;
  const ref = doc(db, 'scenes', safeId);

  const cleanObjects = stripUndefined(
    payload.objects.filter((o) => o.primitive !== 'imported').slice(0, 60)
  );
  const cleanTimeline = stripUndefined({
    playing: Boolean(payload.timeline.playing),
    currentFrame: Math.max(1, Math.round(payload.timeline.currentFrame || 1)),
    totalFrames: Math.max(12, Math.min(2400, Math.round(payload.timeline.totalFrames || 120))),
    fps: Math.max(6, Math.min(60, Math.round(payload.timeline.fps || 24))),
    loop: Boolean(payload.timeline.loop),
    easing: payload.timeline.easing ?? 'smooth',
    autoKey: Boolean(payload.timeline.autoKey),
  });
  const cleanWorld = stripUndefined({ ...payload.world });
  const title = (payload.title.trim() || 'Studio Scene').slice(0, 80);
  const selectedId = (payload.selectedId ?? '').slice(0, 128);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        title,
        selectedId,
        shadingMode: payload.shadingMode,
        timeline: cleanTimeline,
        world: cleanWorld,
        objects: cleanObjects,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title,
        selectedId,
        shadingMode: payload.shadingMode,
        timeline: cleanTimeline,
        world: cleanWorld,
        objects: cleanObjects,
        updatedAt: serverTimestamp(),
      });
    }
    return safeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudScene(sceneId: string): Promise<void> {
  const safeId = sanitizeDocId(sceneId);
  const path = `scenes/${safeId}`;
  try {
    await deleteDoc(doc(db, 'scenes', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadCloudAnimations(uid: string): Promise<CloudAnimationRecord[]> {
  if (!uid || !auth.currentUser?.emailVerified) return [];
  const collectionPath = 'animations';
  try {
    const q = query(
      collection(db, collectionPath),
      where('ownerId', '==', uid),
      limit(25)
    );
    const snap = await getDocs(q);
    const records: CloudAnimationRecord[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const updatedTs = data.updatedAt as { toMillis?: () => number } | undefined;
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        name: String(data.name ?? 'Animation Clip'),
        fps: Number(data.fps ?? 24),
        totalFrames: Number(data.totalFrames ?? 120),
        easing: (data.easing as AnimationEasing) ?? 'smooth',
        tracks: Array.isArray(data.tracks) ? (data.tracks as AnimationClipTrack[]) : [],
        updatedAtMs: typeof updatedTs?.toMillis === 'function' ? updatedTs.toMillis() : Date.now(),
      };
    });
    return records.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionPath);
  }
}

export async function saveCloudAnimation(
  uid: string,
  animId: string,
  clip: AnimationClipDocument
): Promise<string> {
  if (!uid || !auth.currentUser?.emailVerified) {
    throw new Error('Verified sign-in required to save animation clips.');
  }
  const safeId = sanitizeDocId(animId);
  const path = `animations/${safeId}`;
  const ref = doc(db, 'animations', safeId);

  const cleanTracks = stripUndefined(clip.tracks.slice(0, 40));
  const name = (clip.name.trim() || 'Animation Clip').slice(0, 80);
  const fps = Math.max(6, Math.min(60, Math.round(clip.fps || 24)));
  const totalFrames = Math.max(12, Math.min(2400, Math.round(clip.totalFrames || 120)));
  const easing: AnimationEasing = clip.easing ?? 'smooth';

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        name,
        fps,
        totalFrames,
        easing,
        tracks: cleanTracks,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name,
        fps,
        totalFrames,
        easing,
        tracks: cleanTracks,
        updatedAt: serverTimestamp(),
      });
    }
    return safeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudAnimation(animId: string): Promise<void> {
  const safeId = sanitizeDocId(animId);
  const path = `animations/${safeId}`;
  try {
    await deleteDoc(doc(db, 'animations', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
