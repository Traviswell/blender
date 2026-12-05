import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Redo2, Undo2, WifiOff } from 'lucide-react';
import { ViewportCanvas, ViewportHandle } from './components/ViewportCanvas';
import { TopBar } from './components/TopBar';
import { StudioDock } from './components/StudioDock';
import { auth, googleAuthProvider } from './lib/firebase';
import {
  CloudAnimationRecord,
  CloudSceneRecord,
  deleteCloudAnimation,
  deleteCloudScene,
  loadCloudAnimations,
  loadCloudScenes,
  saveCloudAnimation,
  saveCloudScene,
  upsertUserProfile,
} from './lib/firestoreStore';
import {
  AgentActivityItem,
  AnimationPresetId,
  CameraPreset,
  CapturedMediaItem,
  DockTab,
  InteractionMode,
  KeyframeData,
  LightingPreset,
  MaterialConfig,
  McpStatusInfo,
  MeshPrimitiveType,
  ModifierConfig,
  ProportionalEditSettings,
  SceneObjectData,
  SceneStats,
  SculptSettings,
  ShadingMode,
  TimelineState,
  TransformMode,
  TransformSpace,
  WorldSettings,
} from './types/scene';
import {
  DEFAULT_MODIFIERS,
  DEFAULT_PROPORTIONAL_EDIT,
  DEFAULT_SCULPT_SETTINGS,
  INITIAL_SCENE_OBJECTS,
  INITIAL_TIMELINE_STATE,
  INITIAL_WORLD_SETTINGS,
  LIGHTING_RIG_PRESETS,
  PRIMITIVE_CATALOG,
  SCENE_TEMPLATES,
} from './engine/presets';
import {
  evaluateKeyframesAtFrame,
  exportAnimationClipDocument,
  generateAnimationPresetKeyframes,
  parseAnimationClipDocument,
  reverseKeyframes,
  scaleKeyframeTiming,
} from './engine/animationEngine';
import { importModelFile } from './engine/importedAssets';

const SHADING_ORDER: ShadingMode[] = ['wireframe', 'solid', 'matcap', 'material', 'rendered'];
const MODE_ORDER: InteractionMode[] = ['object', 'edit', 'sculpt'];
const STORAGE_KEY = 'blender_web_studio_v2';
const MAX_HISTORY = 25;

function triggerHaptic(): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(8);
  }
}

function normalizeMaterial(mat?: Partial<MaterialConfig>): MaterialConfig {
  return {
    color: mat?.color ?? '#a1a1aa',
    metalness: mat?.metalness ?? 0.35,
    roughness: mat?.roughness ?? 0.38,
    clearcoat: mat?.clearcoat ?? 0.25,
    transmission: mat?.transmission ?? 0,
    ior: mat?.ior ?? 1.5,
    emissive: mat?.emissive ?? '#000000',
    emissiveIntensity: mat?.emissiveIntensity ?? 0,
    flatShading: mat?.flatShading ?? false,
    wireframeOverlay: mat?.wireframeOverlay ?? false,
    textureType: mat?.textureType ?? 'none',
    textureRepeat: mat?.textureRepeat ?? 2,
    bumpScale: mat?.bumpScale ?? 0.02,
    lightIntensity: mat?.lightIntensity,
    lightDistance: mat?.lightDistance,
  };
}

function normalizeObjects(list: SceneObjectData[]): SceneObjectData[] {
  return list
    .filter((o) => o.primitive !== 'imported')
    .map((o) => ({
      ...o,
      material: normalizeMaterial(o.material),
      modifiers: { ...DEFAULT_MODIFIERS, ...(o.modifiers ?? {}) },
    }));
}

function loadSavedState(): { objects: SceneObjectData[]; world: WorldSettings } | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { objects?: SceneObjectData[]; world?: WorldSettings };
    if (!Array.isArray(parsed.objects) || parsed.objects.length === 0) return null;
    const validObjects = normalizeObjects(parsed.objects);
    return {
      objects: validObjects.length > 0 ? validObjects : INITIAL_SCENE_OBJECTS,
      world: { ...INITIAL_WORLD_SETTINGS, ...(parsed.world ?? {}) },
    };
  } catch {
    return null;
  }
}

export function App() {
  const viewportRef = useRef<ViewportHandle | null>(null);
  const saved = useMemo(() => loadSavedState(), []);

  const [objects, setObjects] = useState<SceneObjectData[]>(
    () => saved?.objects ?? INITIAL_SCENE_OBJECTS
  );
  const [past, setPast] = useState<SceneObjectData[][]>([]);
  const [future, setFuture] = useState<SceneObjectData[][]>([]);

  const [selectedId, setSelectedId] = useState<string | null>(
    () =>
      (saved?.objects ?? INITIAL_SCENE_OBJECTS)[1]?.id ??
      (saved?.objects ?? INITIAL_SCENE_OBJECTS)[0]?.id ??
      null
  );
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('object');
  const [sculptSettings, setSculptSettings] = useState<SculptSettings>(DEFAULT_SCULPT_SETTINGS);
  const [proportionalEdit, setProportionalEdit] = useState<ProportionalEditSettings>(
    DEFAULT_PROPORTIONAL_EDIT
  );
  const [selectedVertexCount, setSelectedVertexCount] = useState(0);
  const [shadingMode, setShadingMode] = useState<ShadingMode>('material');
  const [transformMode, setTransformMode] = useState<TransformMode>('translate');
  const [transformSpace, setTransformSpace] = useState<TransformSpace>('world');
  const [snapEnabled, setSnapEnabled] = useState(false);
  const [world, setWorld] = useState<WorldSettings>(
    () => saved?.world ?? INITIAL_WORLD_SETTINGS
  );
  const [timeline, setTimeline] = useState<TimelineState>(INITIAL_TIMELINE_STATE);
  const [activeTab, setActiveTab] = useState<DockTab | null>(null);
  const [stats, setStats] = useState<SceneStats>({ objects: 4, vertices: 0, triangles: 0 });
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [captures, setCaptures] = useState<CapturedMediaItem[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [copiedPose, setCopiedPose] = useState<{
    position: [number, number, number];
    rotation: [number, number, number];
    scale: [number, number, number];
  } | null>(null);
  const [mcpStatus, setMcpStatus] = useState<McpStatusInfo | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [cloudScenes, setCloudScenes] = useState<CloudSceneRecord[]>([]);
  const [cloudAnimations, setCloudAnimations] = useState<CloudAnimationRecord[]>([]);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);

  const clientIdRef = useRef<string>(
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `studio-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );
  const applyingRemoteRef = useRef(false);
  const hasUserMutatedRef = useRef(false);
  const sseConnectedRef = useRef(false);
  const timelineRef = useRef(timeline);
  timelineRef.current = timeline;
  const capturesRef = useRef(captures);
  capturesRef.current = captures;

  useEffect(() => {
    return () => {
      capturesRef.current.forEach((item) => URL.revokeObjectURL(item.url));
    };
  }, []);

  const refreshMcpInfo = useCallback(async () => {
    try {
      const res = await fetch('/api/mcp/info');
      if (!res.ok) return;
      const info = (await res.json()) as McpStatusInfo;
      setMcpStatus(info);
    } catch {
      // Ignore transient network errors when offline
    }
  }, []);

  // Autosave procedural scene and world settings to localStorage
  useEffect(() => {
    try {
      const serializable = objects.filter((o) => o.primitive !== 'imported');
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ objects: serializable, world })
      );
    } catch {
      // Ignore storage quota issues on heavy sculpt deltas
    }
  }, [objects, world]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const commitObjects = useCallback(
    (updater: (prev: SceneObjectData[]) => SceneObjectData[]) => {
      hasUserMutatedRef.current = true;
      setObjects((prev) => {
        const next = updater(prev);
        setPast((h) => [...h.slice(-(MAX_HISTORY - 1)), prev]);
        setFuture([]);
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      setObjects((curr) => {
        setFuture((f) => [curr, ...f]);
        return previous;
      });
      triggerHaptic();
      return prevPast.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0];
      setObjects((curr) => {
        setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), curr]);
        return next;
      });
      triggerHaptic();
      return prevFuture.slice(1);
    });
  }, []);

  const selectedObject = useMemo(
    () => objects.find((o) => o.id === selectedId) ?? null,
    [objects, selectedId]
  );

  const handleSelectTab = useCallback((tab: DockTab | null) => {
    triggerHaptic();
    setActiveTab(tab);
    if (tab === 'sculpt') {
      setInteractionMode('sculpt');
    } else if (tab === 'edit') {
      setInteractionMode('edit');
    } else if (tab === 'transform') {
      setInteractionMode('object');
    }
  }, []);

  const handleAddPrimitive = useCallback(
    (type: Exclude<MeshPrimitiveType, 'imported'>) => {
      triggerHaptic();
      const meta = PRIMITIVE_CATALOG.find((p) => p.type === type);
      const id = `obj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const isLight = type === 'point_light' || type === 'spot_light';
      commitObjects((prev) => {
        const count = prev.filter((o) => o.primitive === type).length;
        const offsetX = isLight ? 1.8 : ((prev.length % 5) - 2) * 0.9;
        const offsetY = isLight ? 3.2 : 0;
        const offsetZ = isLight ? 1.8 : (Math.floor(prev.length / 5) % 3) * 0.9;
        const next: SceneObjectData = {
          id,
          name:
            count > 0
              ? `${meta?.label ?? type}.${String(count).padStart(3, '0')}`
              : meta?.label ?? type,
          primitive: type,
          visible: true,
          position: [
            Number(offsetX.toFixed(2)),
            Number(offsetY.toFixed(2)),
            Number(offsetZ.toFixed(2)),
          ],
          rotation: [0, 0, 0],
          scale: [1, 1, 1],
          material: normalizeMaterial({
            color: meta?.defaultColor ?? '#a1a1aa',
            lightIntensity: isLight ? 18 : undefined,
            lightDistance: isLight ? 18 : undefined,
          }),
          modifiers: { ...DEFAULT_MODIFIERS },
        };
        return [...prev, next];
      });
      setSelectedId(id);
    },
    [commitObjects]
  );

  const handleImportModelFile = useCallback(
    async (file: File) => {
      const { key, name } = await importModelFile(file);
      triggerHaptic();
      const id = `obj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      commitObjects((prev) => [
        ...prev,
        {
          id,
          name,
          primitive: 'imported',
          importedAssetKey: key,
          visible: true,
          position: [0, 0, 0],
          rotation: [0, 0, 0],
          scale: [1, 1, 1],
          material: normalizeMaterial({
            color: '#d4d4d8',
            metalness: 0.25,
            roughness: 0.45,
            clearcoat: 0.2,
          }),
          modifiers: { ...DEFAULT_MODIFIERS, subdivision: 0 },
        },
      ]);
      setSelectedId(id);
      viewportRef.current?.setCameraPreset('frame');
    },
    [commitObjects]
  );

  const handleExportProjectJSON = useCallback(() => {
    triggerHaptic();
    const serializable = objects.filter((o) => o.primitive !== 'imported');
    const payload = {
      version: 1,
      app: 'Blender Web Studio',
      objects: serializable,
      world,
      timeline: { ...timeline, playing: false },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'scene-project.bws.json';
    a.click();
    URL.revokeObjectURL(url);
  }, [objects, world, timeline]);

  const handleImportProjectJSON = useCallback(
    async (file: File) => {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        objects?: SceneObjectData[];
        world?: Partial<WorldSettings>;
        timeline?: Partial<TimelineState>;
      };
      if (!Array.isArray(parsed.objects) || parsed.objects.length === 0) {
        throw new Error('Project file contains no scene objects.');
      }
      const nextObjects = normalizeObjects(parsed.objects);
      if (nextObjects.length === 0) {
        throw new Error('Project file contains no supported procedural objects.');
      }
      triggerHaptic();
      commitObjects(() => nextObjects);
      if (parsed.world) {
        setWorld({ ...INITIAL_WORLD_SETTINGS, ...parsed.world });
      }
      if (parsed.timeline) {
        setTimeline({ ...INITIAL_TIMELINE_STATE, ...parsed.timeline, playing: false });
      }
      setSelectedId(nextObjects[0]?.id ?? null);
      setInteractionMode('object');
    },
    [commitObjects]
  );

  const handleResetScene = useCallback(() => {
    triggerHaptic();
    commitObjects(() => INITIAL_SCENE_OBJECTS);
    setWorld(INITIAL_WORLD_SETTINGS);
    setTimeline(INITIAL_TIMELINE_STATE);
    setSelectedId('obj-cow');
    setInteractionMode('object');
    viewportRef.current?.setCameraPreset('perspective');
  }, [commitObjects]);

  const handleApplyTemplate = useCallback(
    (templateId: string) => {
      const tpl = SCENE_TEMPLATES.find((t) => t.id === templateId);
      if (!tpl) return;
      triggerHaptic();
      commitObjects(() =>
        tpl.objects.map((o) => ({
          ...o,
          material: { ...o.material },
          modifiers: { ...o.modifiers },
          keyframes: o.keyframes ? o.keyframes.map((k) => ({ ...k })) : undefined,
        }))
      );
      setWorld({ ...tpl.world });
      setTimeline({
        ...INITIAL_TIMELINE_STATE,
        playing: Boolean(tpl.autoPlay),
        easing: tpl.id === 'cow_chase' ? 'linear' : 'smooth',
      });
      setShadingMode(tpl.shadingMode);
      setSelectedId(tpl.selectedId);
      setInteractionMode(tpl.id === 'sculpt_clay' ? 'sculpt' : 'object');
      viewportRef.current?.setCameraPreset('perspective');
    },
    [commitObjects]
  );

  const handleRenameObject = useCallback((id: string, name: string) => {
    setObjects((prev) => prev.map((o) => (o.id === id ? { ...o, name } : o)));
  }, []);

  const handleDuplicateSelected = useCallback(() => {
    if (!selectedObject) return;
    triggerHaptic();
    const id = `obj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const copy: SceneObjectData = {
      ...selectedObject,
      id,
      name: `${selectedObject.name} Copy`,
      position: [
        Number((selectedObject.position[0] + 1.2).toFixed(2)),
        selectedObject.position[1],
        selectedObject.position[2],
      ],
      material: { ...selectedObject.material },
      modifiers: { ...selectedObject.modifiers },
      keyframes: selectedObject.keyframes
        ? selectedObject.keyframes.map((k) => ({ ...k }))
        : undefined,
      sculptPositions: selectedObject.sculptPositions
        ? { ...selectedObject.sculptPositions }
        : undefined,
    };
    commitObjects((prev) => [...prev, copy]);
    setSelectedId(id);
  }, [selectedObject, commitObjects]);

  const handleDeleteObject = useCallback(
    (id: string) => {
      triggerHaptic();
      commitObjects((prev) => prev.filter((o) => o.id !== id));
      if (selectedId === id) {
        setSelectedId(null);
      }
    },
    [selectedId, commitObjects]
  );

  const handleToggleVisibility = useCallback(
    (id: string) => {
      commitObjects((prev) =>
        prev.map((o) => (o.id === id ? { ...o, visible: !o.visible } : o))
      );
    },
    [commitObjects]
  );

  const gizmoStartSnapshotRef = useRef<SceneObjectData[] | null>(null);
  const handleTransformFromGizmo = useCallback(
    (
      id: string,
      position: [number, number, number],
      rotation: [number, number, number],
      scale: [number, number, number],
      commitHistory = false
    ) => {
      setObjects((prev) => {
        if (!gizmoStartSnapshotRef.current) {
          gizmoStartSnapshotRef.current = prev;
        }
        const tl = timelineRef.current;
        const shouldAutoKey = Boolean(commitHistory && tl.autoKey);
        const targetFrame = Math.max(1, Math.round(tl.currentFrame));
        const next = prev.map((o) => {
          if (o.id !== id) return o;
          if (!shouldAutoKey) return { ...o, position, rotation, scale };
          const entry: KeyframeData = {
            frame: targetFrame,
            position: [...position],
            rotation: [...rotation],
            scale: [...scale],
          };
          const existing = (o.keyframes ?? []).filter((k) => Math.round(k.frame) !== targetFrame);
          const sorted = [...existing, entry].sort((a, b) => a.frame - b.frame);
          return { ...o, position, rotation, scale, keyframes: sorted };
        });
        if (commitHistory && gizmoStartSnapshotRef.current) {
          const snap = gizmoStartSnapshotRef.current;
          gizmoStartSnapshotRef.current = null;
          setPast((h) => [...h.slice(-(MAX_HISTORY - 1)), snap]);
          setFuture([]);
        }
        return next;
      });
    },
    []
  );

  const handleCommitSculpt = useCallback(
    (id: string, sculptPositions: Record<number, number[]>) => {
      commitObjects((prev) =>
        prev.map((o) => (o.id === id ? { ...o, sculptPositions } : o))
      );
    },
    [commitObjects]
  );

  const handleClearSculpt = useCallback(() => {
    if (!selectedId) return;
    triggerHaptic();
    commitObjects((prev) =>
      prev.map((o) => (o.id === selectedId ? { ...o, sculptPositions: undefined } : o))
    );
  }, [selectedId, commitObjects]);

  const handleUpdateTransform = useCallback(
    (axis: 'position' | 'rotation' | 'scale', index: 0 | 1 | 2, value: number) => {
      if (!selectedId) return;
      const tl = timelineRef.current;
      const targetFrame = Math.max(1, Math.round(tl.currentFrame));
      commitObjects((prev) =>
        prev.map((o) => {
          if (o.id !== selectedId) return o;
          const tuple: [number, number, number] = [...o[axis]];
          tuple[index] = value;
          const updated: SceneObjectData = { ...o, [axis]: tuple };
          if (!tl.autoKey) return updated;
          const entry: KeyframeData = {
            frame: targetFrame,
            position: [...updated.position],
            rotation: [...updated.rotation],
            scale: [...updated.scale],
          };
          const existing = (o.keyframes ?? []).filter((k) => Math.round(k.frame) !== targetFrame);
          return {
            ...updated,
            keyframes: [...existing, entry].sort((a, b) => a.frame - b.frame),
          };
        })
      );
    },
    [selectedId, commitObjects]
  );

  const handleResetTransform = useCallback(() => {
    if (!selectedId) return;
    triggerHaptic();
    commitObjects((prev) =>
      prev.map((o) =>
        o.id === selectedId
          ? { ...o, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] }
          : o
      )
    );
  }, [selectedId, commitObjects]);

  const handleUpdateMaterial = useCallback(
    (patch: Partial<MaterialConfig>) => {
      if (!selectedId) return;
      commitObjects((prev) =>
        prev.map((o) =>
          o.id === selectedId ? { ...o, material: { ...o.material, ...patch } } : o
        )
      );
    },
    [selectedId, commitObjects]
  );

  const handleUpdateModifiers = useCallback(
    (patch: Partial<ModifierConfig>) => {
      if (!selectedId) return;
      commitObjects((prev) =>
        prev.map((o) =>
          o.id === selectedId
            ? { ...o, modifiers: { ...o.modifiers, ...patch }, sculptPositions: undefined }
            : o
        )
      );
    },
    [selectedId, commitObjects]
  );

  const handleUpdateTimeline = useCallback((patch: Partial<TimelineState>) => {
    setTimeline((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleTimelineFrameUpdate = useCallback((frame: number) => {
    setTimeline((prev) => (prev.currentFrame === frame ? prev : { ...prev, currentFrame: frame }));
  }, []);

  const handleInsertKeyframe = useCallback(() => {
    if (!selectedId) return;
    triggerHaptic();
    const targetFrame = Math.round(timeline.currentFrame);
    commitObjects((prev) =>
      prev.map((o) => {
        if (o.id !== selectedId) return o;
        const entry: KeyframeData = {
          frame: targetFrame,
          position: [...o.position],
          rotation: [...o.rotation],
          scale: [...o.scale],
        };
        const existing = (o.keyframes ?? []).filter((k) => Math.round(k.frame) !== targetFrame);
        const sorted = [...existing, entry].sort((a, b) => a.frame - b.frame);
        return { ...o, keyframes: sorted };
      })
    );
  }, [selectedId, timeline.currentFrame, commitObjects]);

  const handleDeleteKeyframe = useCallback(
    (frame: number) => {
      if (!selectedId) return;
      triggerHaptic();
      const targetFrame = Math.round(frame);
      commitObjects((prev) =>
        prev.map((o) => {
          if (o.id !== selectedId || !o.keyframes) return o;
          const remaining = o.keyframes.filter((k) => Math.round(k.frame) !== targetFrame);
          return { ...o, keyframes: remaining.length > 0 ? remaining : undefined };
        })
      );
    },
    [selectedId, commitObjects]
  );

  const handleTimelinePlayingChange = useCallback((playing: boolean) => {
    setTimeline((prev) => (prev.playing === playing ? prev : { ...prev, playing }));
  }, []);

  const handleApplyAnimationPreset = useCallback(
    (preset: AnimationPresetId) => {
      if (!selectedId) return;
      triggerHaptic();
      const target = objects.find((o) => o.id === selectedId);
      if (!target) return;
      const { keyframes, easing } = generateAnimationPresetKeyframes(
        preset,
        {
          position: target.position,
          rotation: target.rotation,
          scale: target.scale,
        },
        timeline.totalFrames
      );
      commitObjects((prev) =>
        prev.map((o) => (o.id === selectedId ? { ...o, keyframes } : o))
      );
      setTimeline((prev) => ({
        ...prev,
        easing,
        currentFrame: 1,
        playing: true,
      }));
    },
    [selectedId, objects, timeline.totalFrames, commitObjects]
  );

  const handleReverseAnimation = useCallback(() => {
    if (!selectedId) return;
    triggerHaptic();
    commitObjects((prev) =>
      prev.map((o) =>
        o.id === selectedId && o.keyframes
          ? { ...o, keyframes: reverseKeyframes(o.keyframes, timeline.totalFrames) }
          : o
      )
    );
  }, [selectedId, timeline.totalFrames, commitObjects]);

  const handleScaleAnimationSpeed = useCallback(
    (factor: number) => {
      if (!selectedId) return;
      triggerHaptic();
      let maxFrameFound = timeline.totalFrames;
      commitObjects((prev) =>
        prev.map((o) => {
          if (o.id !== selectedId || !o.keyframes || o.keyframes.length === 0) return o;
          const scaled = scaleKeyframeTiming(o.keyframes, factor, 600);
          maxFrameFound = Math.max(24, ...scaled.map((k) => k.frame));
          return { ...o, keyframes: scaled };
        })
      );
      setTimeline((prev) => ({
        ...prev,
        totalFrames: Math.max(24, Math.min(600, maxFrameFound)),
      }));
    },
    [selectedId, timeline.totalFrames, commitObjects]
  );

  const handleClearObjectAnimation = useCallback(() => {
    if (!selectedId) return;
    triggerHaptic();
    commitObjects((prev) =>
      prev.map((o) => (o.id === selectedId ? { ...o, keyframes: undefined } : o))
    );
    setTimeline((prev) => ({ ...prev, playing: false, currentFrame: 1 }));
  }, [selectedId, commitObjects]);

  const handleCopyCurrentPose = useCallback(() => {
    if (!selectedObject) return;
    triggerHaptic();
    const evaluated =
      selectedObject.keyframes && selectedObject.keyframes.length > 0
        ? evaluateKeyframesAtFrame(
            selectedObject.keyframes,
            timeline.currentFrame,
            timeline.easing
          )
        : null;
    setCopiedPose({
      position: [...(evaluated?.position ?? selectedObject.position)],
      rotation: [...(evaluated?.rotation ?? selectedObject.rotation)],
      scale: [...(evaluated?.scale ?? selectedObject.scale)],
    });
  }, [selectedObject, timeline.currentFrame, timeline.easing]);

  const handlePastePoseAtFrame = useCallback(() => {
    if (!selectedId || !copiedPose) return;
    triggerHaptic();
    const targetFrame = Math.max(1, Math.round(timeline.currentFrame));
    commitObjects((prev) =>
      prev.map((o) => {
        if (o.id !== selectedId) return o;
        const entry: KeyframeData = {
          frame: targetFrame,
          position: [...copiedPose.position],
          rotation: [...copiedPose.rotation],
          scale: [...copiedPose.scale],
        };
        const existing = (o.keyframes ?? []).filter((k) => Math.round(k.frame) !== targetFrame);
        return {
          ...o,
          position: [...copiedPose.position],
          rotation: [...copiedPose.rotation],
          scale: [...copiedPose.scale],
          keyframes: [...existing, entry].sort((a, b) => a.frame - b.frame),
        };
      })
    );
  }, [selectedId, copiedPose, timeline.currentFrame, commitObjects]);

  const handleExportAnimationJSON = useCallback(() => {
    triggerHaptic();
    const doc = exportAnimationClipDocument(objects, selectedId, timeline);
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'blender-animation.bwa.json';
    a.click();
    URL.revokeObjectURL(url);
  }, [objects, selectedId, timeline]);

  const handleImportAnimationJSON = useCallback(
    async (file: File) => {
      const text = await file.text();
      const doc = parseAnimationClipDocument(text);
      triggerHaptic();
      commitObjects((prev) =>
        prev.map((o) => {
          const byName = doc.tracks.find(
            (t) => t.objectName.trim().toLowerCase() === o.name.trim().toLowerCase()
          );
          if (byName) {
            return { ...o, keyframes: byName.keyframes };
          }
          if (o.id === selectedId && doc.tracks[0]) {
            return { ...o, keyframes: doc.tracks[0].keyframes };
          }
          return o;
        })
      );
      setTimeline((prev) => ({
        ...prev,
        fps: doc.fps,
        totalFrames: doc.totalFrames,
        easing: doc.easing,
        currentFrame: 1,
        playing: true,
      }));
    },
    [selectedId, commitObjects]
  );

  const handleCapturePhoto = useCallback(() => {
    triggerHaptic();
    void viewportRef.current?.capturePhoto(true);
  }, []);

  const handleToggleVideoRecord = useCallback(() => {
    triggerHaptic();
    if (isRecording) {
      viewportRef.current?.stopVideoRecording();
    } else {
      viewportRef.current?.startVideoRecording('manual');
    }
  }, [isRecording]);

  const handleRecordAnimationVideo = useCallback(() => {
    triggerHaptic();
    viewportRef.current?.startVideoRecording('animation');
  }, []);

  const handleMediaCaptured = useCallback((item: CapturedMediaItem) => {
    triggerHaptic();
    setCaptures((prev) => [item, ...prev].slice(0, 24));
    if (item.kind === 'video') {
      setActiveTab('captures');
    }
  }, []);

  const handleDeleteCapture = useCallback((id: string) => {
    triggerHaptic();
    setCaptures((prev) => {
      const target = prev.find((c) => c.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((c) => c.id !== id);
    });
  }, []);

  const handleTestMcpAgent = useCallback(
    async (action: 'bounce' | 'spin' | 'gold' = 'bounce') => {
      triggerHaptic();
      const toolCall =
        action === 'gold'
          ? {
              name: 'update_material',
              arguments: {
                objectId: selectedId ?? undefined,
                color: '#fbbf24',
                metalness: 0.96,
                roughness: 0.18,
                clearcoat: 0.35,
              },
            }
          : {
              name: 'apply_animation_preset',
              arguments: {
                preset: action === 'spin' ? 'turntable_360' : 'bounce_drop',
                objectId: selectedId ?? undefined,
                play: true,
              },
            };

      await fetch('/mcp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: `ui-test-${Date.now()}`,
          method: 'tools/call',
          params: toolCall,
        }),
      });
      void refreshMcpInfo();
    },
    [selectedId, refreshMcpInfo]
  );

  const handleUpdateWorld = useCallback((patch: Partial<WorldSettings>) => {
    setWorld((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleApplyLightingPreset = useCallback((preset: LightingPreset) => {
    triggerHaptic();
    const rig = LIGHTING_RIG_PRESETS[preset];
    setWorld((prev) => ({
      ...prev,
      lightingPreset: preset,
      keyIntensity: rig.keyIntensity,
      rimIntensity: rig.rimIntensity,
    }));
  }, []);

  const handleCameraPreset = useCallback((preset: CameraPreset | 'frame') => {
    triggerHaptic();
    viewportRef.current?.setCameraPreset(preset);
  }, []);

  // Live SSE bridge for MCP AI agents & multi-tab sync
  useEffect(() => {
    void refreshMcpInfo();
    if (typeof EventSource === 'undefined') return;
    const es = new EventSource('/api/studio/events');
    es.onopen = () => {
      sseConnectedRef.current = true;
      void refreshMcpInfo();
    };

    es.addEventListener('state_sync', (ev) => {
      try {
        const payload = JSON.parse((ev as MessageEvent).data) as {
          sourceClientId?: string;
          state?: {
            objects?: SceneObjectData[];
            selectedId?: string | null;
            timeline?: Partial<TimelineState>;
            world?: Partial<WorldSettings>;
            shadingMode?: ShadingMode;
            revision?: number;
          };
        };
        if (payload.sourceClientId === clientIdRef.current) return;
        if (payload.sourceClientId === 'server-init') {
          if (saved && (payload.state?.revision ?? 1) <= 1) {
            return;
          }
        }
        if (!payload.state) return;

        applyingRemoteRef.current = true;
        if (Array.isArray(payload.state.objects)) {
          const remoteObjs = normalizeObjects(payload.state.objects);
          setObjects((prev) => {
            const imported = prev.filter((o) => o.primitive === 'imported');
            return [...remoteObjs, ...imported];
          });
        }
        if (payload.state.selectedId !== undefined) {
          setSelectedId(payload.state.selectedId);
        }
        if (payload.state.timeline) {
          setTimeline((prev) => ({ ...prev, ...payload.state!.timeline }));
        }
        if (payload.state.world) {
          setWorld((prev) => ({ ...prev, ...payload.state!.world }));
        }
        if (payload.state.shadingMode) {
          setShadingMode(payload.state.shadingMode);
        }
        window.setTimeout(() => {
          applyingRemoteRef.current = false;
        }, 60);
        void refreshMcpInfo();
      } catch {
        // Ignore malformed SSE event payload
      }
    });

    es.addEventListener('agent_activity', (ev) => {
      try {
        const entry = JSON.parse((ev as MessageEvent).data) as AgentActivityItem;
        setMcpStatus((prev) =>
          prev
            ? {
                ...prev,
                recentActivity: [
                  entry,
                  ...prev.recentActivity.filter((a) => a.id !== entry.id),
                ].slice(0, 25),
              }
            : prev
        );
      } catch {
        // Ignore malformed activity event
      }
    });

    es.addEventListener('viewport_command', (ev) => {
      try {
        const cmd = JSON.parse((ev as MessageEvent).data) as
          | { type: 'camera'; preset: CameraPreset | 'frame' }
          | { type: 'capture'; kind: 'photo' | 'video' };
        if (cmd.type === 'camera') {
          viewportRef.current?.setCameraPreset(cmd.preset);
        } else if (cmd.type === 'capture') {
          if (cmd.kind === 'photo') {
            void viewportRef.current?.capturePhoto(false);
            setActiveTab('captures');
          } else {
            viewportRef.current?.startVideoRecording('animation');
            setActiveTab('captures');
          }
        }
      } catch {
        // Ignore malformed viewport command
      }
    });

    return () => {
      sseConnectedRef.current = false;
      es.close();
    };
  }, [refreshMcpInfo, saved]);

  // Debounced sync of local studio edits up to the MCP server store
  useEffect(() => {
    if (applyingRemoteRef.current) return;
    const timer = window.setTimeout(() => {
      if (applyingRemoteRef.current) return;
      const serializable = objects.filter((o) => o.primitive !== 'imported');
      void fetch('/api/studio/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: clientIdRef.current,
          objects: serializable,
          selectedId,
          timeline: {
            playing: timeline.playing,
            currentFrame: Math.round(timelineRef.current.currentFrame),
            totalFrames: timeline.totalFrames,
            fps: timeline.fps,
            loop: timeline.loop,
            easing: timeline.easing,
            autoKey: timeline.autoKey,
          },
          world,
          shadingMode,
        }),
      }).catch(() => {
        // Ignore when offline
      });
    }, 280);
    return () => window.clearTimeout(timer);
  }, [
    objects,
    selectedId,
    timeline.playing,
    timeline.totalFrames,
    timeline.fps,
    timeline.loop,
    timeline.easing,
    timeline.autoKey,
    world,
    shadingMode,
  ]);

  // Firebase Auth & Cloud Scene / Animation Hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setCloudError(null);
      if (!nextUser || !nextUser.emailVerified) {
        setCloudScenes([]);
        setCloudAnimations([]);
        return;
      }
      try {
        await upsertUserProfile(nextUser);
        const [scenesList, animsList] = await Promise.all([
          loadCloudScenes(nextUser.uid),
          loadCloudAnimations(nextUser.uid),
        ]);
        setCloudScenes(scenesList);
        setCloudAnimations(animsList);
      } catch (err) {
        setCloudError(err instanceof Error ? err.message : 'Unable to load cloud library.');
      }
    });
    return unsub;
  }, []);

  // Debounced cloud auto-sync after user edits (never on animation frame ticks)
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;
    if (!hasUserMutatedRef.current || applyingRemoteRef.current) return;
    const timer = window.setTimeout(() => {
      if (!hasUserMutatedRef.current || applyingRemoteRef.current) return;
      void saveCloudScene(user.uid, `active-scene-${user.uid}`, {
        title: 'Current Studio Scene',
        selectedId,
        shadingMode,
        timeline: {
          ...timelineRef.current,
          currentFrame: Math.max(1, Math.round(timelineRef.current.currentFrame)),
        },
        world,
        objects,
      })
        .then(() => loadCloudScenes(user.uid))
        .then((list) => setCloudScenes(list))
        .catch(() => {
          // Non-fatal background auto-sync skip
        });
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [authReady, user, objects, selectedId, world, shadingMode]);

  const handleSignIn = useCallback(async () => {
    setAuthBusy(true);
    setCloudError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled or failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setCloudError('Could not complete Google Sign-In.');
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setCloudError(null);
    await signOut(auth);
  }, []);

  const handleSaveCloudScene = useCallback(
    async (title?: string) => {
      if (!user || !user.emailVerified) return;
      setCloudSyncing(true);
      setCloudError(null);
      try {
        const sceneTitle = title?.trim() || `Scene ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
        const sceneId = title?.trim() ? `scene-${Date.now()}` : `active-scene-${user.uid}`;
        await saveCloudScene(user.uid, sceneId, {
          title: sceneTitle,
          selectedId,
          shadingMode,
          timeline,
          world,
          objects,
        });
        const list = await loadCloudScenes(user.uid);
        setCloudScenes(list);
      } catch (err) {
        setCloudError(err instanceof Error ? err.message : 'Failed to save cloud scene.');
      } finally {
        setCloudSyncing(false);
      }
    },
    [user, selectedId, shadingMode, timeline, world, objects]
  );

  const handleLoadCloudScene = useCallback(
    (record: CloudSceneRecord) => {
      triggerHaptic();
      const normalized = normalizeObjects(record.objects);
      const nextObjects = normalized.length > 0 ? normalized : INITIAL_SCENE_OBJECTS;
      commitObjects(() => nextObjects);
      setWorld({ ...INITIAL_WORLD_SETTINGS, ...(record.world ?? {}) });
      setTimeline({ ...INITIAL_TIMELINE_STATE, ...(record.timeline ?? {}) });
      setShadingMode(record.shadingMode ?? 'material');
      setSelectedId(record.selectedId || nextObjects[0]?.id || null);
      setInteractionMode('object');
    },
    [commitObjects]
  );

  const handleDeleteCloudScene = useCallback(
    async (sceneId: string) => {
      if (!user) return;
      setCloudError(null);
      try {
        await deleteCloudScene(sceneId);
        setCloudScenes((prev) => prev.filter((s) => s.id !== sceneId));
      } catch (err) {
        setCloudError(err instanceof Error ? err.message : 'Failed to delete cloud scene.');
      }
    },
    [user]
  );

  const handleSaveCloudAnimation = useCallback(
    async (name?: string) => {
      if (!user || !user.emailVerified) return;
      setCloudSyncing(true);
      setCloudError(null);
      try {
        const doc = exportAnimationClipDocument(objects, selectedId, timeline);
        if (name?.trim()) doc.name = name.trim();
        await saveCloudAnimation(user.uid, `anim-${Date.now()}`, doc);
        const list = await loadCloudAnimations(user.uid);
        setCloudAnimations(list);
      } catch (err) {
        setCloudError(err instanceof Error ? err.message : 'Failed to save animation clip.');
      } finally {
        setCloudSyncing(false);
      }
    },
    [user, objects, selectedId, timeline]
  );

  const handleLoadCloudAnimation = useCallback(
    (record: CloudAnimationRecord) => {
      triggerHaptic();
      commitObjects((prev) =>
        prev.map((o) => {
          const byName = record.tracks.find(
            (t) => t.objectName.trim().toLowerCase() === o.name.trim().toLowerCase()
          );
          if (byName) return { ...o, keyframes: byName.keyframes };
          if (o.id === selectedId && record.tracks[0]) {
            return { ...o, keyframes: record.tracks[0].keyframes };
          }
          return o;
        })
      );
      setTimeline((prev) => ({
        ...prev,
        fps: record.fps,
        totalFrames: record.totalFrames,
        easing: record.easing,
        currentFrame: 1,
        playing: true,
      }));
    },
    [selectedId, commitObjects]
  );

  const handleDeleteCloudAnimation = useCallback(
    async (animId: string) => {
      if (!user) return;
      setCloudError(null);
      try {
        await deleteCloudAnimation(animId);
        setCloudAnimations((prev) => prev.filter((a) => a.id !== animId));
      } catch (err) {
        setCloudError(err instanceof Error ? err.message : 'Failed to delete animation clip.');
      }
    },
    [user]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }

      if (key === 'tab') {
        e.preventDefault();
        setInteractionMode((prev) => {
          const idx = MODE_ORDER.indexOf(prev);
          return MODE_ORDER[(idx + 1) % MODE_ORDER.length];
        });
      } else if (key === ' ') {
        e.preventDefault();
        setTimeline((prev) => ({ ...prev, playing: !prev.playing }));
      } else if (key === 'i') {
        handleInsertKeyframe();
      } else if (key === 'g') {
        setInteractionMode('object');
        setTransformMode('translate');
      } else if (key === 'r') {
        setInteractionMode('object');
        setTransformMode('rotate');
      } else if (key === 's') {
        setInteractionMode('object');
        setTransformMode('scale');
      } else if (key === 'q') {
        setInteractionMode('object');
        setTransformMode('select');
      } else if (key === 'b') {
        setInteractionMode((m) => (m === 'sculpt' ? 'object' : 'sculpt'));
      } else if (key === 'o') {
        setProportionalEdit((prev) => ({ ...prev, enabled: !prev.enabled }));
      } else if (key === 'z') {
        setShadingMode((prev) => {
          const idx = SHADING_ORDER.indexOf(prev);
          return SHADING_ORDER[(idx + 1) % SHADING_ORDER.length];
        });
      } else if (key === 'f') {
        handleCameraPreset('frame');
      } else if (key === '1') {
        handleCameraPreset('front');
      } else if (key === '3') {
        handleCameraPreset('right');
      } else if (key === '7') {
        handleCameraPreset('top');
      } else if (key === '0') {
        handleCameraPreset('perspective');
      } else if (key === 'h') {
        setActiveTab((prev) => (prev ? null : 'scene'));
      } else if ((key === 'delete' || key === 'x') && selectedId) {
        handleDeleteObject(selectedId);
      } else if (e.shiftKey && key === 'd') {
        e.preventDefault();
        handleDuplicateSelected();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    selectedId,
    handleUndo,
    handleRedo,
    handleInsertKeyframe,
    handleCameraPreset,
    handleDeleteObject,
    handleDuplicateSelected,
  ]);

  const modeLabel =
    interactionMode === 'sculpt'
      ? 'Sculpt'
      : interactionMode === 'edit'
      ? 'Shape'
      : 'Move';

  return (
    <div className="relative flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#161618] text-zinc-100">
      <TopBar
        shadingMode={shadingMode}
        isRecording={isRecording}
        recordingSeconds={recordingSeconds}
        user={
          user
            ? {
                uid: user.uid,
                displayName: user.displayName,
                email: user.email,
              }
            : null
        }
        authBusy={authBusy}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        onChangeShading={setShadingMode}
        onCameraPreset={handleCameraPreset}
        onCapturePhoto={handleCapturePhoto}
        onToggleVideoRecord={handleToggleVideoRecord}
        onRecordAnimationVideo={handleRecordAnimationVideo}
        onExportAnimationJSON={handleExportAnimationJSON}
        onExportPNG={() => viewportRef.current?.exportPNG()}
        onExportGLB={() => viewportRef.current?.exportGLB()}
        onExportOBJ={() => viewportRef.current?.exportOBJ()}
        onExportSTL={() => viewportRef.current?.exportSTL()}
      />

      <main className="relative flex-1 w-full overflow-hidden">
        <ViewportCanvas
          ref={viewportRef}
          objects={objects}
          selectedId={selectedId}
          interactionMode={interactionMode}
          sculptSettings={sculptSettings}
          proportionalEdit={proportionalEdit}
          shadingMode={shadingMode}
          transformMode={transformMode}
          transformSpace={transformSpace}
          snapEnabled={snapEnabled}
          world={world}
          timeline={timeline}
          onSelectObject={(id) => {
            if (id) triggerHaptic();
            setSelectedId(id);
          }}
          onTransformObject={handleTransformFromGizmo}
          onCommitSculpt={handleCommitSculpt}
          onVertexSelectionChange={setSelectedVertexCount}
          onTimelineFrameUpdate={handleTimelineFrameUpdate}
          onTimelinePlayingChange={handleTimelinePlayingChange}
          onStatsChange={setStats}
          onMediaCaptured={handleMediaCaptured}
          onRecordingStateChange={(recording, elapsedSec) => {
            setIsRecording(recording);
            setRecordingSeconds(elapsedSec);
          }}
        />

        {/* Top-Left Telemetry + Quick Touch Mode Switcher */}
        <div className="pointer-events-none absolute left-3 top-2.5 z-10 flex flex-col items-start gap-1.5">
          <div className="flex items-center gap-2 text-[11px] text-zinc-400 font-mono-nums">
            <span className="font-sans font-medium text-zinc-200">
              {selectedObject ? selectedObject.name : 'No Selection'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{modeLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{stats.triangles.toLocaleString()} tris</span>
            {(timeline.playing || timeline.currentFrame > 1) && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#fbbf24]">F{timeline.currentFrame}</span>
              </>
            )}
          </div>

          <div
            role="group"
            aria-label="Interaction mode"
            className="pointer-events-auto flex items-center gap-0.5 rounded-xl border border-zinc-800 bg-[#1b1b1f]/90 p-0.5"
          >
            {(
              [
                { id: 'object', label: 'Move' },
                { id: 'edit', label: 'Shape' },
                { id: 'sculpt', label: 'Sculpt' },
              ] as const
            ).map((m) => {
              const active = interactionMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic();
                    setInteractionMode(m.id);
                  }}
                  className={`min-h-[34px] rounded-lg px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#e87d0d] text-zinc-950 font-semibold'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Top-Right Quick Undo/Redo & Camera Axis Snap Strip */}
        <div className="absolute right-3 top-2.5 z-10 flex items-center gap-1.5">
          <div className="flex items-center gap-0.5 rounded-xl border border-zinc-800 bg-[#1b1b1f]/90 p-0.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={past.length === 0}
              aria-label="Undo"
              title="Undo (Ctrl+Z)"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-200 hover:bg-zinc-800 disabled:opacity-30"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={future.length === 0}
              aria-label="Redo"
              title="Redo (Ctrl+Shift+Z)"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-200 hover:bg-zinc-800 disabled:opacity-30"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-0.5 rounded-xl border border-zinc-800 bg-[#1b1b1f]/90 p-0.5">
            {(
              [
                { id: 'perspective', label: '3D', color: 'text-zinc-200' },
                { id: 'right', label: 'X', color: 'text-red-400' },
                { id: 'top', label: 'Y', color: 'text-emerald-400' },
                { id: 'front', label: 'Z', color: 'text-sky-400' },
              ] as const
            ).map((axis) => (
              <button
                key={axis.id}
                type="button"
                onClick={() => handleCameraPreset(axis.id)}
                className={`min-h-[32px] min-w-[30px] rounded-lg px-1.5 text-[11px] font-semibold hover:bg-zinc-800 transition-colors ${axis.color}`}
                title={`Snap to ${axis.label} View`}
              >
                {axis.label}
              </button>
            ))}
          </div>
        </div>

        {/* Static Offline Mode Banner when offline */}
        {!isOnline && (
          <div className="pointer-events-none absolute left-3 top-20 z-10 flex items-center gap-1.5 rounded-xl bg-amber-500/95 px-2.5 py-1 text-[11px] font-semibold text-zinc-950">
            <WifiOff className="h-3.5 w-3.5" />
            <span>Offline Mode</span>
          </div>
        )}
      </main>

      <StudioDock
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        objects={objects}
        selectedObject={selectedObject}
        stats={stats}
        interactionMode={interactionMode}
        sculptSettings={sculptSettings}
        proportionalEdit={proportionalEdit}
        selectedVertexCount={selectedVertexCount}
        transformMode={transformMode}
        transformSpace={transformSpace}
        snapEnabled={snapEnabled}
        world={world}
        timeline={timeline}
        captures={captures}
        isRecording={isRecording}
        recordingSeconds={recordingSeconds}
        copiedPose={copiedPose}
        mcpStatus={mcpStatus}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onSelectObject={(id) => {
          triggerHaptic();
          setSelectedId(id);
        }}
        onRenameObject={handleRenameObject}
        onAddPrimitive={handleAddPrimitive}
        onApplyTemplate={handleApplyTemplate}
        onImportModelFile={handleImportModelFile}
        onExportProjectJSON={handleExportProjectJSON}
        onImportProjectJSON={handleImportProjectJSON}
        onResetScene={handleResetScene}
        onDuplicateSelected={handleDuplicateSelected}
        onDeleteObject={handleDeleteObject}
        onToggleVisibility={handleToggleVisibility}
        onChangeInteractionMode={setInteractionMode}
        onUpdateSculptSettings={(patch) =>
          setSculptSettings((prev) => ({ ...prev, ...patch }))
        }
        onUpdateProportionalEdit={(patch) =>
          setProportionalEdit((prev) => ({ ...prev, ...patch }))
        }
        onClearSculpt={handleClearSculpt}
        onRunEditOp={(op, amount) => {
          triggerHaptic();
          viewportRef.current?.runEditOperation(op, amount);
        }}
        onClearVertexSelection={() => viewportRef.current?.clearVertexSelection()}
        onChangeTransformMode={setTransformMode}
        onChangeTransformSpace={setTransformSpace}
        onToggleSnap={() => setSnapEnabled((prev) => !prev)}
        onUpdateTransform={handleUpdateTransform}
        onResetTransform={handleResetTransform}
        onDropToFloor={() => {
          triggerHaptic();
          viewportRef.current?.dropSelectedToFloor();
        }}
        onUpdateMaterial={handleUpdateMaterial}
        onUpdateModifiers={handleUpdateModifiers}
        onUpdateTimeline={handleUpdateTimeline}
        onInsertKeyframe={handleInsertKeyframe}
        onDeleteKeyframe={handleDeleteKeyframe}
        onApplyAnimationPreset={handleApplyAnimationPreset}
        onReverseAnimation={handleReverseAnimation}
        onScaleAnimationSpeed={handleScaleAnimationSpeed}
        onClearObjectAnimation={handleClearObjectAnimation}
        onCopyCurrentPose={handleCopyCurrentPose}
        onPastePoseAtFrame={handlePastePoseAtFrame}
        onExportAnimationJSON={handleExportAnimationJSON}
        onImportAnimationJSON={handleImportAnimationJSON}
        onExportAnimatedGLB={() => viewportRef.current?.exportGLB()}
        onCapturePhoto={handleCapturePhoto}
        onToggleVideoRecord={handleToggleVideoRecord}
        onRecordAnimationVideo={handleRecordAnimationVideo}
        onDeleteCapture={handleDeleteCapture}
        onTestMcpAgent={handleTestMcpAgent}
        onRefreshMcpInfo={refreshMcpInfo}
        onUpdateWorld={handleUpdateWorld}
        onApplyLightingPreset={handleApplyLightingPreset}
        onCameraPreset={handleCameraPreset}
        isSignedIn={Boolean(user && user.emailVerified)}
        authBusy={authBusy}
        cloudScenes={cloudScenes}
        cloudAnimations={cloudAnimations}
        cloudSyncing={cloudSyncing}
        cloudError={cloudError}
        onSignIn={() => void handleSignIn()}
        onSaveCloudScene={handleSaveCloudScene}
        onLoadCloudScene={handleLoadCloudScene}
        onDeleteCloudScene={handleDeleteCloudScene}
        onSaveCloudAnimation={handleSaveCloudAnimation}
        onLoadCloudAnimation={handleLoadCloudAnimation}
        onDeleteCloudAnimation={handleDeleteCloudAnimation}
      />
    </div>
  );
}

export default App;
