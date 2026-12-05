import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Redo2, Undo2, WifiOff } from 'lucide-react';
import { ViewportCanvas, ViewportHandle } from './components/ViewportCanvas';
import { TopBar } from './components/TopBar';
import { StudioDock } from './components/StudioDock';
import {
  CameraPreset,
  DockTab,
  InteractionMode,
  KeyframeData,
  LightingPreset,
  MaterialConfig,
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
import { importModelFile } from './engine/importedAssets';

const SHADING_ORDER: ShadingMode[] = ['wireframe', 'solid', 'matcap', 'material', 'rendered'];
const MODE_ORDER: InteractionMode[] = ['object', 'edit', 'sculpt'];
const STORAGE_KEY = 'blender_web_studio_v1';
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
    setSelectedId('obj-suzanne');
    setInteractionMode('object');
    viewportRef.current?.setCameraPreset('perspective');
  }, [commitObjects]);

  const handleApplyTemplate = useCallback(
    (templateId: string) => {
      const tpl = SCENE_TEMPLATES.find((t) => t.id === templateId);
      if (!tpl) return;
      triggerHaptic();
      commitObjects(() => tpl.objects.map((o) => ({ ...o, material: { ...o.material }, modifiers: { ...o.modifiers } })));
      setWorld({ ...tpl.world });
      setTimeline({ ...INITIAL_TIMELINE_STATE });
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
        const next = prev.map((o) =>
          o.id === id ? { ...o, position, rotation, scale } : o
        );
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
      commitObjects((prev) =>
        prev.map((o) => {
          if (o.id !== selectedId) return o;
          const tuple: [number, number, number] = [...o[axis]];
          tuple[index] = value;
          return { ...o, [axis]: tuple };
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
      ? 'Sculpt Mode'
      : interactionMode === 'edit'
      ? 'Edit Mode'
      : 'Object Mode';

  return (
    <div className="relative flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#161618] text-zinc-100">
      <TopBar
        shadingMode={shadingMode}
        onChangeShading={setShadingMode}
        onCameraPreset={handleCameraPreset}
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
                { id: 'object', label: 'Obj' },
                { id: 'edit', label: 'Edit' },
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
        onUpdateWorld={handleUpdateWorld}
        onApplyLightingPreset={handleApplyLightingPreset}
        onCameraPreset={handleCameraPreset}
      />
    </div>
  );
}

export default App;
