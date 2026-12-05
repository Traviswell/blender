import React, { useRef, useState } from 'react';
import {
  ArrowDownToLine,
  Box,
  Brush,
  ChevronDown,
  Copy,
  Crosshair,
  Eye,
  EyeOff,
  FileUp,
  Film,
  FlipHorizontal2,
  FolderOpen,
  Globe,
  KeyRound,
  Layers,
  Lightbulb,
  MousePointer,
  Move,
  Palette,
  Pause,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Save,
  Scaling,
  SkipBack,
  SkipForward,
  Sliders,
  Square,
  Trash2,
  Undo2,
} from 'lucide-react';
import {
  CameraPreset,
  DockTab,
  InteractionMode,
  LightingPreset,
  MaterialConfig,
  MeshPrimitiveType,
  ModifierConfig,
  ProceduralTextureType,
  ProportionalEditSettings,
  SceneObjectData,
  SceneStats,
  SculptBrush,
  SculptSettings,
  TimelineState,
  TransformMode,
  TransformSpace,
  WorldSettings,
} from '../types/scene';
import { MeshEditOp } from '../engine/editModeEngine';
import {
  LIGHTING_RIG_PRESETS,
  MATERIAL_PRESETS,
  PRIMITIVE_CATALOG,
  SCENE_TEMPLATES,
} from '../engine/presets';

interface StudioDockProps {
  activeTab: DockTab | null;
  onSelectTab: (tab: DockTab | null) => void;
  objects: SceneObjectData[];
  selectedObject: SceneObjectData | null;
  stats: SceneStats;
  interactionMode: InteractionMode;
  sculptSettings: SculptSettings;
  proportionalEdit: ProportionalEditSettings;
  selectedVertexCount: number;
  transformMode: TransformMode;
  transformSpace: TransformSpace;
  snapEnabled: boolean;
  world: WorldSettings;
  timeline: TimelineState;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSelectObject: (id: string) => void;
  onRenameObject: (id: string, name: string) => void;
  onAddPrimitive: (type: Exclude<MeshPrimitiveType, 'imported'>) => void;
  onApplyTemplate: (templateId: string) => void;
  onImportModelFile: (file: File) => Promise<void>;
  onExportProjectJSON: () => void;
  onImportProjectJSON: (file: File) => Promise<void>;
  onResetScene: () => void;
  onDuplicateSelected: () => void;
  onDeleteObject: (id: string) => void;
  onToggleVisibility: (id: string) => void;
  onChangeInteractionMode: (mode: InteractionMode) => void;
  onUpdateSculptSettings: (patch: Partial<SculptSettings>) => void;
  onUpdateProportionalEdit: (patch: Partial<ProportionalEditSettings>) => void;
  onClearSculpt: () => void;
  onRunEditOp: (op: MeshEditOp, amount: number) => void;
  onClearVertexSelection: () => void;
  onChangeTransformMode: (mode: TransformMode) => void;
  onChangeTransformSpace: (space: TransformSpace) => void;
  onToggleSnap: () => void;
  onUpdateTransform: (
    axis: 'position' | 'rotation' | 'scale',
    index: 0 | 1 | 2,
    value: number
  ) => void;
  onResetTransform: () => void;
  onDropToFloor: () => void;
  onUpdateMaterial: (patch: Partial<MaterialConfig>) => void;
  onUpdateModifiers: (patch: Partial<ModifierConfig>) => void;
  onUpdateTimeline: (patch: Partial<TimelineState>) => void;
  onInsertKeyframe: () => void;
  onDeleteKeyframe: (frame: number) => void;
  onUpdateWorld: (patch: Partial<WorldSettings>) => void;
  onApplyLightingPreset: (preset: LightingPreset) => void;
  onCameraPreset: (preset: CameraPreset | 'frame') => void;
}

const DOCK_TABS: Array<{ id: DockTab; label: string; icon: React.ReactNode }> = [
  { id: 'scene', label: 'Scene', icon: <Layers className="h-4 w-4 sm:h-5 sm:w-5" /> },
  { id: 'transform', label: 'Move', icon: <Move className="h-4 w-4 sm:h-5 sm:w-5" /> },
  { id: 'edit', label: 'Edit', icon: <Crosshair className="h-4 w-4 sm:h-5 sm:w-5" /> },
  { id: 'sculpt', label: 'Sculpt', icon: <Brush className="h-4 w-4 sm:h-5 sm:w-5" /> },
  { id: 'material', label: 'Shader', icon: <Palette className="h-4 w-4 sm:h-5 sm:w-5" /> },
  { id: 'modifiers', label: 'Mods', icon: <Sliders className="h-4 w-4 sm:h-5 sm:w-5" /> },
  { id: 'timeline', label: 'Anim', icon: <Film className="h-4 w-4 sm:h-5 sm:w-5" /> },
  { id: 'world', label: 'World', icon: <Globe className="h-4 w-4 sm:h-5 sm:w-5" /> },
];

const SCULPT_BRUSHES: Array<{ id: SculptBrush; label: string }> = [
  { id: 'draw', label: 'Draw' },
  { id: 'inflate', label: 'Inflate' },
  { id: 'pinch', label: 'Pinch' },
  { id: 'flatten', label: 'Flatten' },
  { id: 'crease', label: 'Crease' },
  { id: 'smooth', label: 'Smooth' },
];

const PROCEDURAL_TEXTURES: Array<{ id: ProceduralTextureType; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'checker', label: 'Checker' },
  { id: 'brushed', label: 'Brushed' },
  { id: 'carbon', label: 'Carbon' },
  { id: 'stone', label: 'Stone' },
  { id: 'wood', label: 'Wood' },
];

export const StudioDock: React.FC<StudioDockProps> = ({
  activeTab,
  onSelectTab,
  objects,
  selectedObject,
  stats,
  interactionMode,
  sculptSettings,
  proportionalEdit,
  selectedVertexCount,
  transformMode,
  transformSpace,
  snapEnabled,
  world,
  timeline,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSelectObject,
  onRenameObject,
  onAddPrimitive,
  onApplyTemplate,
  onImportModelFile,
  onExportProjectJSON,
  onImportProjectJSON,
  onResetScene,
  onDuplicateSelected,
  onDeleteObject,
  onToggleVisibility,
  onChangeInteractionMode,
  onUpdateSculptSettings,
  onUpdateProportionalEdit,
  onClearSculpt,
  onRunEditOp,
  onClearVertexSelection,
  onChangeTransformMode,
  onChangeTransformSpace,
  onToggleSnap,
  onUpdateTransform,
  onResetTransform,
  onDropToFloor,
  onUpdateMaterial,
  onUpdateModifiers,
  onUpdateTimeline,
  onInsertKeyframe,
  onDeleteKeyframe,
  onUpdateWorld,
  onApplyLightingPreset,
  onCameraPreset,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const projectInputRef = useRef<HTMLInputElement | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const isExpanded = activeTab !== null;
  const isLightSelected =
    selectedObject?.primitive === 'point_light' || selectedObject?.primitive === 'spot_light';

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    setImporting(true);
    try {
      await onImportModelFile(file);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Unable to load 3D file');
    } finally {
      setImporting(false);
    }
  };

  const handleProjectFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    try {
      await onImportProjectJSON(file);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Invalid .bws.json project file');
    }
  };

  const selectedKeyframes = selectedObject?.keyframes ?? [];
  const hasKeyframeAtCurrent = selectedKeyframes.some(
    (k) => Math.round(k.frame) === Math.round(timeline.currentFrame)
  );

  return (
    <div className="pointer-events-none fixed bottom-0 left-0 right-0 z-30 flex flex-col items-center">
      {isExpanded && (
        <div className="pointer-events-auto w-full sm:max-w-[900px] rounded-t-3xl border-t border-x border-zinc-800 bg-[#1b1b1f] shadow-2xl">
          {/* Sheet Header */}
          <div className="flex items-center justify-between px-4 pt-2 pb-1.5 border-b border-zinc-800/80">
            <div className="flex items-center gap-2 text-xs text-zinc-400 font-mono-nums">
              <span className="font-sans font-semibold text-zinc-200">
                {DOCK_TABS.find((t) => t.id === activeTab)?.label}
              </span>
              <span aria-hidden="true">·</span>
              <span>{stats.objects} Obj</span>
              <span aria-hidden="true">·</span>
              <span>{stats.triangles.toLocaleString()} Tris</span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                aria-label="Undo"
                title="Undo (Ctrl+Z)"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-300 hover:bg-zinc-800 disabled:opacity-30"
              >
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                aria-label="Redo"
                title="Redo (Ctrl+Shift+Z)"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-300 hover:bg-zinc-800 disabled:opacity-30"
              >
                <Redo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onSelectTab(null)}
                aria-label="Collapse tool sheet"
                className="flex min-h-[40px] items-center gap-1 rounded-xl px-2.5 text-xs font-medium text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 whitespace-nowrap"
              >
                <span>Hide</span>
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="max-h-[42vh] overflow-y-auto px-4 py-3 space-y-4">
            {/* TAB 1: SCENE, PRIMITIVES, LIGHTS, IMPORT & PROJECT I/O */}
            {activeTab === 'scene' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-400">
                    Add Mesh, Light, or Project
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".glb,.gltf,.obj,.stl"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <input
                      ref={projectInputRef}
                      type="file"
                      accept=".json,.bws.json"
                      onChange={handleProjectFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={importing}
                      onClick={() => fileInputRef.current?.click()}
                      className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800 px-3 text-xs font-medium text-zinc-100 hover:bg-zinc-700 disabled:opacity-50 whitespace-nowrap"
                    >
                      <FileUp className="h-3.5 w-3.5 text-[#e87d0d]" />
                      <span>{importing ? 'Loading…' : 'Import 3D'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onExportProjectJSON}
                      title="Save Scene Project (.bws.json)"
                      className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-zinc-800 bg-[#242429] px-3 text-xs font-medium text-zinc-200 hover:bg-zinc-800 whitespace-nowrap"
                    >
                      <Save className="h-3.5 w-3.5 text-sky-400" />
                      <span>Save</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => projectInputRef.current?.click()}
                      title="Load Scene Project (.bws.json)"
                      className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-zinc-800 bg-[#242429] px-3 text-xs font-medium text-zinc-200 hover:bg-zinc-800 whitespace-nowrap"
                    >
                      <FolderOpen className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Load</span>
                    </button>
                    <button
                      type="button"
                      onClick={onResetScene}
                      className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-zinc-800 bg-[#242429] px-3 text-xs font-medium text-zinc-300 hover:bg-zinc-800 whitespace-nowrap"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset</span>
                    </button>
                  </div>
                </div>

                {importError && (
                  <p className="rounded-xl bg-red-950/60 px-3 py-2 text-xs text-red-300">
                    {importError}
                  </p>
                )}

                <div>
                  <span className="mb-1.5 block text-xs font-medium text-zinc-400">
                    Scene Templates
                  </span>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {SCENE_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => onApplyTemplate(tpl.id)}
                        className="flex min-h-[40px] items-center rounded-xl border border-zinc-800 bg-[#222227] px-3 text-xs font-medium text-zinc-200 hover:border-[#e87d0d]/60 hover:bg-[#2a2a30] whitespace-nowrap shrink-0"
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex gap-2 overflow-x-auto pb-1">
                  {PRIMITIVE_CATALOG.map((item) => {
                    const isLight = item.type === 'point_light' || item.type === 'spot_light';
                    return (
                      <button
                        key={item.type}
                        type="button"
                        onClick={() => onAddPrimitive(item.type)}
                        className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-zinc-800 bg-[#242429] px-3 text-xs font-medium text-zinc-200 hover:border-[#e87d0d]/60 hover:bg-[#2a2a30] whitespace-nowrap shrink-0"
                      >
                        {isLight ? (
                          <Lightbulb className="h-3.5 w-3.5 text-amber-300" />
                        ) : (
                          <Plus className="h-3.5 w-3.5 text-[#e87d0d]" />
                        )}
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-zinc-400">Scene Outliner</span>
                    {selectedObject && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <input
                          type="text"
                          value={selectedObject.name}
                          onChange={(e) => onRenameObject(selectedObject.id, e.target.value)}
                          aria-label="Rename selected object"
                          className="min-h-[38px] w-36 rounded-lg border border-zinc-700 bg-[#242429] px-2.5 text-xs text-zinc-100 focus:border-[#e87d0d] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={onDuplicateSelected}
                          className="flex min-h-[38px] items-center gap-1 rounded-lg bg-zinc-800 px-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700 whitespace-nowrap"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          <span>Duplicate</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteObject(selectedObject.id)}
                          className="flex min-h-[38px] items-center gap-1 rounded-lg bg-red-950/60 px-2.5 text-xs font-medium text-red-300 hover:bg-red-900/60 whitespace-nowrap"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {objects.map((obj) => {
                      const isSelected = selectedObject?.id === obj.id;
                      const objIsLight =
                        obj.primitive === 'point_light' || obj.primitive === 'spot_light';
                      return (
                        <div
                          key={obj.id}
                          className={`flex min-h-[48px] items-center justify-between rounded-xl border px-3 transition-colors ${
                            isSelected
                              ? 'border-[#e87d0d] bg-[#e87d0d]/12'
                              : 'border-zinc-800/90 bg-[#222227] hover:border-zinc-700'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onSelectObject(obj.id)}
                            className="flex min-h-[44px] flex-1 items-center gap-2.5 text-left"
                          >
                            {objIsLight ? (
                              <Lightbulb
                                className={`h-4 w-4 shrink-0 ${
                                  isSelected ? 'text-amber-300' : 'text-zinc-400'
                                }`}
                              />
                            ) : (
                              <Box
                                className={`h-4 w-4 shrink-0 ${
                                  isSelected ? 'text-[#e87d0d]' : 'text-zinc-400'
                                }`}
                              />
                            )}
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold text-zinc-100">
                                {obj.name}
                              </div>
                              <div className="text-[11px] text-zinc-400 font-mono-nums">
                                {obj.position[0].toFixed(1)}, {obj.position[1].toFixed(1)},{' '}
                                {obj.position[2].toFixed(1)}
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => onToggleVisibility(obj.id)}
                            aria-label={obj.visible ? `Hide ${obj.name}` : `Show ${obj.name}`}
                            className="flex h-11 w-11 items-center justify-center rounded-xl text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                          >
                            {obj.visible ? (
                              <Eye className="h-4 w-4" />
                            ) : (
                              <EyeOff className="h-4 w-4 text-zinc-600" />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: TRANSFORM & GIZMO */}
            {activeTab === 'transform' && (
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 rounded-xl bg-[#242429] p-1 border border-zinc-800">
                    {(
                      [
                        { id: 'select', label: 'Select', icon: <MousePointer className="h-4 w-4" /> },
                        { id: 'translate', label: 'Move', icon: <Move className="h-4 w-4" /> },
                        { id: 'rotate', label: 'Rotate', icon: <RotateCw className="h-4 w-4" /> },
                        { id: 'scale', label: 'Scale', icon: <Scaling className="h-4 w-4" /> },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          onChangeInteractionMode('object');
                          onChangeTransformMode(m.id);
                        }}
                        className={`flex min-h-[44px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          interactionMode === 'object' && transformMode === m.id
                            ? 'bg-[#e87d0d] text-zinc-950 font-semibold'
                            : 'text-zinc-300 hover:bg-zinc-800'
                        }`}
                      >
                        {m.icon}
                        <span>{m.label}</span>
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeTransformSpace(transformSpace === 'world' ? 'local' : 'world')
                      }
                      className="min-h-[44px] rounded-xl border border-zinc-800 bg-[#242429] px-3 text-xs font-medium text-zinc-200 hover:bg-zinc-800 whitespace-nowrap"
                    >
                      Space: {transformSpace === 'world' ? 'World' : 'Local'}
                    </button>
                    <button
                      type="button"
                      onClick={onToggleSnap}
                      className={`min-h-[44px] rounded-xl border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                        snapEnabled
                          ? 'border-[#e87d0d] bg-[#e87d0d]/15 text-[#fbbf24]'
                          : 'border-zinc-800 bg-[#242429] text-zinc-300'
                      }`}
                    >
                      Snap {snapEnabled ? 'On' : 'Off'}
                    </button>
                  </div>
                </div>

                {selectedObject ? (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-medium text-zinc-300">
                          {selectedObject.name}
                        </span>
                        {stats.selectedDimensions && !isLightSelected && (
                          <span className="ml-2 text-[11px] text-zinc-400 font-mono-nums">
                            {stats.selectedDimensions[0]} × {stats.selectedDimensions[1]} ×{' '}
                            {stats.selectedDimensions[2]} m
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {!isLightSelected && (
                          <button
                            type="button"
                            onClick={onDropToFloor}
                            className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700 whitespace-nowrap"
                          >
                            <ArrowDownToLine className="h-3.5 w-3.5 text-[#e87d0d]" />
                            <span>Drop to Floor</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={onResetTransform}
                          className="min-h-[38px] rounded-lg px-2.5 text-xs font-medium text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 whitespace-nowrap"
                        >
                          Reset Transform
                        </button>
                      </div>
                    </div>

                    {(
                      [
                        { key: 'position', label: 'Location', step: 0.1 },
                        { key: 'rotation', label: 'Rotation °', step: 5 },
                        { key: 'scale', label: 'Scale', step: 0.1 },
                      ] as const
                    ).map((row) => (
                      <div key={row.key} className="grid grid-cols-4 items-center gap-2">
                        <span className="text-xs text-zinc-400">{row.label}</span>
                        {([0, 1, 2] as const).map((axisIdx) => {
                          const axisColor =
                            axisIdx === 0
                              ? 'text-red-400'
                              : axisIdx === 1
                              ? 'text-emerald-400'
                              : 'text-sky-400';
                          const axisName = axisIdx === 0 ? 'X' : axisIdx === 1 ? 'Y' : 'Z';
                          return (
                            <label
                              key={axisIdx}
                              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-zinc-800 bg-[#242429] px-2.5"
                            >
                              <span className={`text-[11px] font-semibold ${axisColor}`}>
                                {axisName}
                              </span>
                              <input
                                type="number"
                                step={row.step}
                                value={selectedObject[row.key][axisIdx]}
                                onChange={(e) => {
                                  const v = parseFloat(e.target.value);
                                  if (!Number.isNaN(v)) {
                                    onUpdateTransform(row.key, axisIdx, v);
                                  }
                                }}
                                className="w-full bg-transparent text-xs text-zinc-100 font-mono-nums focus:outline-none"
                              />
                            </label>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="py-3 text-center text-xs text-zinc-400">
                    Tap any mesh in the 3D viewport or Outliner to inspect and transform it.
                  </p>
                )}
              </div>
            )}

            {/* TAB 3: EDIT MODE (VERTEX SELECTION & MESH OPERATIONS) */}
            {activeTab === 'edit' && (
              <div className="space-y-3.5">
                {selectedObject && !isLightSelected ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2.5">
                      <div className="text-xs text-zinc-300">
                        <span className="font-semibold text-zinc-100">{selectedObject.name}</span>
                        <span className="mx-2 text-zinc-600" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono-nums text-sky-400">
                          {selectedVertexCount > 0
                            ? `${selectedVertexCount} welded vertices`
                            : 'Tap surface to pick vertex'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {interactionMode !== 'edit' && (
                          <button
                            type="button"
                            onClick={() => onChangeInteractionMode('edit')}
                            className="min-h-[40px] rounded-lg bg-[#e87d0d] px-3 text-xs font-semibold text-zinc-950 whitespace-nowrap"
                          >
                            Enter Edit Mode
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={selectedVertexCount === 0}
                          onClick={onClearVertexSelection}
                          className="min-h-[40px] rounded-lg border border-zinc-700 bg-zinc-800 px-3 text-xs font-medium text-zinc-200 hover:bg-zinc-700 disabled:opacity-35 whitespace-nowrap"
                        >
                          Clear Pick
                        </button>
                        <button
                          type="button"
                          onClick={onClearSculpt}
                          className="min-h-[40px] rounded-lg border border-zinc-800 bg-[#1b1b1f] px-3 text-xs font-medium text-zinc-300 hover:bg-zinc-800 whitespace-nowrap"
                        >
                          Reset Mesh
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateProportionalEdit({ enabled: !proportionalEdit.enabled })
                        }
                        className={`min-h-[42px] rounded-xl border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                          proportionalEdit.enabled
                            ? 'border-[#e87d0d] bg-[#e87d0d]/15 text-[#fbbf24]'
                            : 'border-zinc-700 bg-[#1b1b1f] text-zinc-300'
                        }`}
                      >
                        Proportional (O): {proportionalEdit.enabled ? 'On' : 'Off'}
                      </button>

                      <label className="flex flex-1 min-w-[160px] items-center gap-3">
                        <span className="text-xs text-zinc-400 whitespace-nowrap">Falloff</span>
                        <input
                          type="range"
                          min={0.25}
                          max={2.0}
                          step={0.05}
                          disabled={!proportionalEdit.enabled}
                          value={proportionalEdit.radius}
                          onChange={(e) =>
                            onUpdateProportionalEdit({ radius: parseFloat(e.target.value) })
                          }
                          className="flex-1 disabled:opacity-40"
                        />
                        <span className="text-xs text-zinc-300 font-mono-nums whitespace-nowrap">
                          {proportionalEdit.radius.toFixed(2)}m
                        </span>
                      </label>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => onRunEditOp('extrude_normal', 0.12)}
                        className="min-h-[44px] rounded-xl border border-zinc-800 bg-[#242429] px-3 text-xs font-medium text-zinc-100 hover:border-[#e87d0d]/70 hover:bg-[#2c2c33] whitespace-nowrap"
                      >
                        Extrude +
                      </button>
                      <button
                        type="button"
                        onClick={() => onRunEditOp('extrude_normal', -0.12)}
                        className="min-h-[44px] rounded-xl border border-zinc-800 bg-[#242429] px-3 text-xs font-medium text-zinc-100 hover:border-[#e87d0d]/70 hover:bg-[#2c2c33] whitespace-nowrap"
                      >
                        Inset -
                      </button>
                      <button
                        type="button"
                        onClick={() => onRunEditOp('smooth_mesh', 0.45)}
                        className="min-h-[44px] rounded-xl border border-zinc-800 bg-[#242429] px-3 text-xs font-medium text-zinc-100 hover:border-[#e87d0d]/70 hover:bg-[#2c2c33] whitespace-nowrap"
                      >
                        Smooth Mesh
                      </button>
                      <button
                        type="button"
                        onClick={() => onRunEditOp('spherize', 0.25)}
                        className="min-h-[44px] rounded-xl border border-zinc-800 bg-[#242429] px-3 text-xs font-medium text-zinc-100 hover:border-[#e87d0d]/70 hover:bg-[#2c2c33] whitespace-nowrap"
                      >
                        Spherize
                      </button>
                      <button
                        type="button"
                        onClick={() => onRunEditOp('noise', 0.08)}
                        className="min-h-[44px] rounded-xl border border-zinc-800 bg-[#242429] px-3 text-xs font-medium text-zinc-100 hover:border-[#e87d0d]/70 hover:bg-[#2c2c33] whitespace-nowrap"
                      >
                        Displace Noise
                      </button>
                      <button
                        type="button"
                        onClick={() => onRunEditOp('snap_grid', 0.25)}
                        className="min-h-[44px] rounded-xl border border-zinc-800 bg-[#242429] px-3 text-xs font-medium text-zinc-100 hover:border-[#e87d0d]/70 hover:bg-[#2c2c33] whitespace-nowrap"
                      >
                        Snap Grid
                      </button>
                    </div>

                    <p className="text-[11px] text-zinc-400">
                      Tap any vertex on {selectedObject.name} to attach a 3D drag gizmo. Toggle
                      Proportional Edit (O) for smooth soft-falloff vertex pulls.
                    </p>
                  </>
                ) : (
                  <p className="py-3 text-center text-xs text-zinc-400">
                    {isLightSelected
                      ? 'Light rigs do not have editable vertices. Select a mesh object first.'
                      : 'Select a mesh in the viewport to edit its vertices.'}
                  </p>
                )}
              </div>
            )}

            {/* TAB 4: TOUCH SCULPTING */}
            {activeTab === 'sculpt' && (
              <div className="space-y-3.5">
                {selectedObject && !isLightSelected ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#242429] p-1 border border-zinc-800">
                        {SCULPT_BRUSHES.map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => {
                              onChangeInteractionMode('sculpt');
                              onUpdateSculptSettings({ brush: b.id });
                            }}
                            className={`min-h-[44px] rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                              interactionMode === 'sculpt' && sculptSettings.brush === b.id
                                ? 'bg-[#e87d0d] text-zinc-950 font-semibold'
                                : 'text-zinc-300 hover:bg-zinc-800'
                            }`}
                          >
                            {b.label}
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSculptSettings({ symmetryX: !sculptSettings.symmetryX })
                          }
                          className={`flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                            sculptSettings.symmetryX
                              ? 'border-sky-400 bg-sky-500/15 text-sky-300'
                              : 'border-zinc-800 bg-[#242429] text-zinc-300'
                          }`}
                        >
                          <FlipHorizontal2 className="h-3.5 w-3.5" />
                          <span>Mirror X</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSculptSettings({ invert: !sculptSettings.invert })
                          }
                          className={`min-h-[44px] rounded-xl border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                            sculptSettings.invert
                              ? 'border-[#e87d0d] bg-[#e87d0d]/15 text-[#fbbf24]'
                              : 'border-zinc-800 bg-[#242429] text-zinc-300'
                          }`}
                        >
                          {sculptSettings.invert ? 'Subtract (-)' : 'Add (+)'}
                        </button>
                        <button
                          type="button"
                          onClick={onClearSculpt}
                          className="min-h-[44px] rounded-xl border border-zinc-800 bg-[#242429] px-3 text-xs font-medium text-zinc-300 hover:bg-zinc-800 whitespace-nowrap"
                        >
                          Reset Mesh
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1.5 rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-zinc-300">Brush Radius</span>
                          <span className="text-zinc-400 font-mono-nums">
                            {sculptSettings.radius.toFixed(2)}m
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.15}
                          max={1.1}
                          step={0.05}
                          value={sculptSettings.radius}
                          onChange={(e) =>
                            onUpdateSculptSettings({ radius: parseFloat(e.target.value) })
                          }
                        />
                      </label>

                      <label className="flex flex-col gap-1.5 rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-zinc-300">Brush Strength</span>
                          <span className="text-zinc-400 font-mono-nums">
                            {sculptSettings.strength.toFixed(2)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.05}
                          max={0.55}
                          step={0.02}
                          value={sculptSettings.strength}
                          onChange={(e) =>
                            onUpdateSculptSettings({ strength: parseFloat(e.target.value) })
                          }
                        />
                      </label>
                    </div>

                    <p className="text-[11px] text-zinc-400">
                      Drag directly on {selectedObject.name} with one finger to sculpt. Drag on empty
                      space or use two fingers to orbit and zoom. Increase Subdivision in Mods for
                      finer clay detail.
                    </p>
                  </>
                ) : (
                  <p className="py-3 text-center text-xs text-zinc-400">
                    {isLightSelected
                      ? 'Light rigs cannot be sculpted. Select a mesh object first.'
                      : 'Select a mesh in the viewport to start finger sculpting.'}
                  </p>
                )}
              </div>
            )}

            {/* TAB 5: MATERIAL, PROCEDURAL TEXTURES & LIGHT PROPERTIES */}
            {activeTab === 'material' && (
              <div className="space-y-3.5">
                {selectedObject ? (
                  isLightSelected ? (
                    <div className="space-y-3">
                      <label className="flex min-h-[48px] items-center justify-between rounded-xl border border-zinc-800 bg-[#242429] px-3">
                        <span className="text-xs text-zinc-200 font-medium">Light Color</span>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-zinc-400 font-mono-nums">
                            {selectedObject.material.color.toUpperCase()}
                          </span>
                          <input
                            type="color"
                            value={selectedObject.material.color}
                            onChange={(e) => onUpdateMaterial({ color: e.target.value })}
                            className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0"
                          />
                        </div>
                      </label>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="flex flex-col gap-1.5 rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-zinc-300">Light Intensity</span>
                            <span className="text-zinc-400 font-mono-nums">
                              {(selectedObject.material.lightIntensity ?? 18).toFixed(0)} W
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={60}
                            step={1}
                            value={selectedObject.material.lightIntensity ?? 18}
                            onChange={(e) =>
                              onUpdateMaterial({ lightIntensity: parseFloat(e.target.value) })
                            }
                          />
                        </label>

                        <label className="flex flex-col gap-1.5 rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-zinc-300">Light Falloff Range</span>
                            <span className="text-zinc-400 font-mono-nums">
                              {(selectedObject.material.lightDistance ?? 18).toFixed(0)} m
                            </span>
                          </div>
                          <input
                            type="range"
                            min={2}
                            max={40}
                            step={1}
                            value={selectedObject.material.lightDistance ?? 18}
                            onChange={(e) =>
                              onUpdateMaterial({ lightDistance: parseFloat(e.target.value) })
                            }
                          />
                        </label>
                      </div>

                      <p className="text-[11px] text-zinc-400">
                        Use Move or Rotate in the Move tab to aim this{' '}
                        {selectedObject.primitive === 'spot_light' ? 'Spot Light' : 'Point Light'}{' '}
                        around the scene.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="flex gap-2 overflow-x-auto pb-1">
                        {MATERIAL_PRESETS.map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => onUpdateMaterial(preset.config)}
                            className="flex min-h-[44px] items-center gap-2 rounded-xl border border-zinc-800 bg-[#242429] px-3 text-xs font-medium text-zinc-200 hover:border-zinc-600 whitespace-nowrap shrink-0"
                          >
                            <span
                              className="h-3.5 w-3.5 rounded-full border border-white/20"
                              style={{ backgroundColor: preset.config.color }}
                            />
                            <span>{preset.label}</span>
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <label className="flex min-h-[44px] items-center justify-between rounded-xl border border-zinc-800 bg-[#242429] px-3">
                          <span className="text-xs text-zinc-300">Base Color</span>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-zinc-400 font-mono-nums">
                              {selectedObject.material.color.toUpperCase()}
                            </span>
                            <input
                              type="color"
                              value={selectedObject.material.color}
                              onChange={(e) => onUpdateMaterial({ color: e.target.value })}
                              className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0"
                            />
                          </div>
                        </label>

                        <label className="flex min-h-[44px] items-center justify-between rounded-xl border border-zinc-800 bg-[#242429] px-3">
                          <span className="text-xs text-zinc-300">Glow Color</span>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-zinc-400 font-mono-nums">
                              {selectedObject.material.emissive.toUpperCase()}
                            </span>
                            <input
                              type="color"
                              value={selectedObject.material.emissive}
                              onChange={(e) => onUpdateMaterial({ emissive: e.target.value })}
                              className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0"
                            />
                          </div>
                        </label>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateMaterial({
                                flatShading: !selectedObject.material.flatShading,
                              })
                            }
                            className={`min-h-[44px] flex-1 rounded-xl border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                              selectedObject.material.flatShading
                                ? 'border-[#e87d0d] bg-[#e87d0d]/15 text-[#fbbf24]'
                                : 'border-zinc-800 bg-[#242429] text-zinc-300'
                            }`}
                          >
                            {selectedObject.material.flatShading ? 'Flat' : 'Smooth'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateMaterial({
                                wireframeOverlay: !selectedObject.material.wireframeOverlay,
                              })
                            }
                            className={`min-h-[44px] flex-1 rounded-xl border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                              selectedObject.material.wireframeOverlay
                                ? 'border-[#e87d0d] bg-[#e87d0d]/15 text-[#fbbf24]'
                                : 'border-zinc-800 bg-[#242429] text-zinc-300'
                            }`}
                          >
                            Wire: {selectedObject.material.wireframeOverlay ? 'On' : 'Off'}
                          </button>
                        </div>
                      </div>

                      <div>
                        <span className="mb-1.5 block text-xs font-medium text-zinc-400">
                          Procedural Surface Texture
                        </span>
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                          {PROCEDURAL_TEXTURES.map((tex) => {
                            const active = (selectedObject.material.textureType ?? 'none') === tex.id;
                            return (
                              <button
                                key={tex.id}
                                type="button"
                                onClick={() => onUpdateMaterial({ textureType: tex.id })}
                                className={`min-h-[44px] rounded-xl border px-2 text-xs font-medium transition-colors whitespace-nowrap ${
                                  active
                                    ? 'border-[#e87d0d] bg-[#e87d0d]/15 text-[#fbbf24]'
                                    : 'border-zinc-800 bg-[#242429] text-zinc-300'
                                }`}
                              >
                                {tex.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {(
                          [
                            {
                              key: 'metalness',
                              label: 'Metallic',
                              min: 0,
                              max: 1,
                              step: 0.02,
                              fallback: 0,
                            },
                            {
                              key: 'roughness',
                              label: 'Roughness',
                              min: 0,
                              max: 1,
                              step: 0.02,
                              fallback: 0.5,
                            },
                            {
                              key: 'clearcoat',
                              label: 'Clearcoat',
                              min: 0,
                              max: 1,
                              step: 0.02,
                              fallback: 0,
                            },
                            {
                              key: 'emissiveIntensity',
                              label: 'Emission',
                              min: 0,
                              max: 2.5,
                              step: 0.05,
                              fallback: 0,
                            },
                            {
                              key: 'transmission',
                              label: 'Glass Transmission',
                              min: 0,
                              max: 0.95,
                              step: 0.02,
                              fallback: 0,
                            },
                            {
                              key: 'ior',
                              label: 'Glass IOR',
                              min: 1.1,
                              max: 2.3,
                              step: 0.02,
                              fallback: 1.5,
                            },
                            {
                              key: 'textureRepeat',
                              label: 'Texture Scale',
                              min: 1,
                              max: 8,
                              step: 0.5,
                              fallback: 2,
                            },
                            {
                              key: 'bumpScale',
                              label: 'Bump Depth',
                              min: 0,
                              max: 0.12,
                              step: 0.005,
                              fallback: 0.02,
                            },
                          ] as const
                        ).map((slider) => {
                          const currentVal = selectedObject.material[slider.key] ?? slider.fallback;
                          return (
                            <label
                              key={slider.key}
                              className="flex flex-col gap-1.5 rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2"
                            >
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-zinc-300">{slider.label}</span>
                                <span className="text-zinc-400 font-mono-nums">
                                  {currentVal.toFixed(slider.step < 0.01 ? 3 : 2)}
                                </span>
                              </div>
                              <input
                                type="range"
                                min={slider.min}
                                max={slider.max}
                                step={slider.step}
                                value={currentVal}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value);
                                  if (
                                    slider.key === 'emissiveIntensity' &&
                                    val > 0 &&
                                    selectedObject.material.emissive === '#000000'
                                  ) {
                                    onUpdateMaterial({
                                      emissiveIntensity: val,
                                      emissive: selectedObject.material.color,
                                    });
                                  } else {
                                    onUpdateMaterial({ [slider.key]: val });
                                  }
                                }}
                              />
                            </label>
                          );
                        })}
                      </div>
                    </>
                  )
                ) : (
                  <p className="py-3 text-center text-xs text-zinc-400">
                    Select an object to edit its PBR shader or light properties.
                  </p>
                )}
              </div>
            )}

            {/* TAB 6: MODIFIERS */}
            {activeTab === 'modifiers' && (
              <div className="space-y-3">
                {selectedObject && !isLightSelected ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex items-center justify-between rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2">
                      <span className="text-xs text-zinc-300">Subdivision Level</span>
                      <div className="flex items-center gap-1">
                        {[0, 1, 2].map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => onUpdateModifiers({ subdivision: lvl })}
                            className={`h-10 w-10 rounded-lg text-xs font-semibold font-mono-nums ${
                              selectedObject.modifiers.subdivision === lvl
                                ? 'bg-[#e87d0d] text-zinc-950'
                                : 'bg-zinc-800 text-zinc-300'
                            }`}
                          >
                            {lvl}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2">
                      <span className="text-xs text-zinc-300">Mirror X Axis</span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateModifiers({ mirrorX: !selectedObject.modifiers.mirrorX })
                        }
                        className={`min-h-[40px] rounded-lg px-3.5 text-xs font-semibold ${
                          selectedObject.modifiers.mirrorX
                            ? 'bg-[#e87d0d] text-zinc-950'
                            : 'bg-zinc-800 text-zinc-300'
                        }`}
                      >
                        {selectedObject.modifiers.mirrorX ? 'Enabled' : 'Disabled'}
                      </button>
                    </div>

                    <label className="flex flex-col gap-1.5 rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-300">Simple Deform (Twist)</span>
                        <span className="text-zinc-400 font-mono-nums">
                          {selectedObject.modifiers.twist.toFixed(2)} rad
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-2}
                        max={2}
                        step={0.05}
                        value={selectedObject.modifiers.twist}
                        onChange={(e) =>
                          onUpdateModifiers({ twist: parseFloat(e.target.value) })
                        }
                      />
                    </label>

                    <label className="flex flex-col gap-1.5 rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-300">Deform (Taper)</span>
                        <span className="text-zinc-400 font-mono-nums">
                          {(selectedObject.modifiers.taper ?? 0).toFixed(2)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-0.8}
                        max={0.8}
                        step={0.05}
                        value={selectedObject.modifiers.taper ?? 0}
                        onChange={(e) =>
                          onUpdateModifiers({ taper: parseFloat(e.target.value) })
                        }
                      />
                    </label>

                    <label className="flex flex-col gap-1.5 rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-300">Deform (Bend)</span>
                        <span className="text-zinc-400 font-mono-nums">
                          {(selectedObject.modifiers.bend ?? 0).toFixed(2)} rad
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-1.5}
                        max={1.5}
                        step={0.05}
                        value={selectedObject.modifiers.bend ?? 0}
                        onChange={(e) =>
                          onUpdateModifiers({ bend: parseFloat(e.target.value) })
                        }
                      />
                    </label>

                    <label className="flex flex-col gap-1.5 rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-300">Bevel Radius (Cube)</span>
                        <span className="text-zinc-400 font-mono-nums">
                          {selectedObject.modifiers.bevel.toFixed(2)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={0.22}
                        step={0.01}
                        value={selectedObject.modifiers.bevel}
                        onChange={(e) =>
                          onUpdateModifiers({ bevel: parseFloat(e.target.value) })
                        }
                      />
                    </label>

                    <label className="flex flex-col gap-1.5 rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-300">Array Count</span>
                        <span className="text-zinc-400 font-mono-nums">
                          {selectedObject.modifiers.arrayCount}x
                        </span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={5}
                        step={1}
                        value={selectedObject.modifiers.arrayCount}
                        onChange={(e) =>
                          onUpdateModifiers({ arrayCount: parseInt(e.target.value, 10) })
                        }
                      />
                    </label>

                    <label className="flex flex-col gap-1.5 rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-300">
                          {selectedObject.modifiers.arrayRadial ? 'Radial Radius' : 'Array Spacing'}
                        </span>
                        <span className="text-zinc-400 font-mono-nums">
                          {selectedObject.modifiers.arrayOffset.toFixed(1)}m
                        </span>
                      </div>
                      <input
                        type="range"
                        min={1.4}
                        max={4.0}
                        step={0.1}
                        value={selectedObject.modifiers.arrayOffset}
                        onChange={(e) =>
                          onUpdateModifiers({ arrayOffset: parseFloat(e.target.value) })
                        }
                      />
                    </label>

                    <div className="flex items-center justify-between rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2 sm:col-span-2">
                      <span className="text-xs text-zinc-300">Array Layout</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onUpdateModifiers({ arrayRadial: false })}
                          className={`min-h-[40px] rounded-lg px-3 text-xs font-semibold ${
                            !selectedObject.modifiers.arrayRadial
                              ? 'bg-[#e87d0d] text-zinc-950'
                              : 'bg-zinc-800 text-zinc-300'
                          }`}
                        >
                          Linear Row
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateModifiers({ arrayRadial: true })}
                          className={`min-h-[40px] rounded-lg px-3 text-xs font-semibold ${
                            selectedObject.modifiers.arrayRadial
                              ? 'bg-[#e87d0d] text-zinc-950'
                              : 'bg-zinc-800 text-zinc-300'
                          }`}
                        >
                          Radial Ring
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="py-3 text-center text-xs text-zinc-400">
                    {isLightSelected
                      ? 'Modifiers apply to mesh objects only.'
                      : 'Select an object to stack non-destructive modifiers.'}
                  </p>
                )}
              </div>
            )}

            {/* TAB 7: KEYFRAME ANIMATION TIMELINE */}
            {activeTab === 'timeline' && (
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-[#242429] p-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onUpdateTimeline({ playing: !timeline.playing })}
                      className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        timeline.playing
                          ? 'bg-[#e87d0d] text-zinc-950'
                          : 'bg-zinc-800 text-zinc-100 hover:bg-zinc-700'
                      }`}
                    >
                      {timeline.playing ? (
                        <Pause className="h-3.5 w-3.5" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )}
                      <span>{timeline.playing ? 'Pause' : 'Play'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateTimeline({ playing: false, currentFrame: 1 })}
                      aria-label="Stop and jump to frame 1"
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-700 bg-[#1b1b1f] text-zinc-300 hover:bg-zinc-800"
                    >
                      <Square className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateTimeline({ loop: !timeline.loop })}
                      className={`min-h-[44px] rounded-xl border px-3 text-xs font-medium whitespace-nowrap ${
                        timeline.loop
                          ? 'border-[#e87d0d] bg-[#e87d0d]/15 text-[#fbbf24]'
                          : 'border-zinc-800 bg-[#1b1b1f] text-zinc-400'
                      }`}
                    >
                      Loop: {timeline.loop ? 'On' : 'Off'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="flex items-center gap-1">
                      {(['smooth', 'linear', 'bounce'] as const).map((easeVal) => (
                        <button
                          key={easeVal}
                          type="button"
                          onClick={() => onUpdateTimeline({ easing: easeVal })}
                          className={`min-h-[40px] rounded-lg px-2.5 text-xs font-medium capitalize ${
                            (timeline.easing ?? 'smooth') === easeVal
                              ? 'bg-[#e87d0d] text-zinc-950 font-semibold'
                              : 'bg-zinc-800 text-zinc-300'
                          }`}
                        >
                          {easeVal}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1">
                      {[12, 24, 30].map((fpsVal) => (
                        <button
                          key={fpsVal}
                          type="button"
                          onClick={() => onUpdateTimeline({ fps: fpsVal })}
                          className={`min-h-[40px] rounded-lg px-2.5 text-xs font-mono-nums font-medium ${
                            timeline.fps === fpsVal
                              ? 'bg-zinc-100 text-zinc-950 font-semibold'
                              : 'bg-zinc-800 text-zinc-300'
                          }`}
                        >
                          {fpsVal}fps
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <label className="flex flex-col gap-1.5 rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-300 font-medium">Timeline Scrubber</span>
                    <span className="text-zinc-200 font-mono-nums">
                      Frame {timeline.currentFrame} / {timeline.totalFrames}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={timeline.totalFrames}
                    step={1}
                    value={timeline.currentFrame}
                    onChange={(e) =>
                      onUpdateTimeline({
                        playing: false,
                        currentFrame: parseInt(e.target.value, 10),
                      })
                    }
                  />
                </label>

                {selectedObject ? (
                  <div className="space-y-2.5 rounded-xl border border-zinc-800 bg-[#242429] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-zinc-200">
                        {selectedObject.name} Keyframes ({selectedKeyframes.length})
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={selectedKeyframes.length === 0}
                          onClick={() => {
                            const prev = [...selectedKeyframes]
                              .reverse()
                              .find((k) => k.frame < timeline.currentFrame);
                            if (prev) onUpdateTimeline({ playing: false, currentFrame: prev.frame });
                          }}
                          aria-label="Previous keyframe"
                          className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700 disabled:opacity-35"
                        >
                          <SkipBack className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={selectedKeyframes.length === 0}
                          onClick={() => {
                            const next = selectedKeyframes.find(
                              (k) => k.frame > timeline.currentFrame
                            );
                            if (next) onUpdateTimeline({ playing: false, currentFrame: next.frame });
                          }}
                          aria-label="Next keyframe"
                          className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700 disabled:opacity-35"
                        >
                          <SkipForward className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={onInsertKeyframe}
                          className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#e87d0d] px-3 text-xs font-semibold text-zinc-950 whitespace-nowrap"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          <span>Insert (I)</span>
                        </button>
                        <button
                          type="button"
                          disabled={!hasKeyframeAtCurrent}
                          onClick={() => onDeleteKeyframe(timeline.currentFrame)}
                          className="min-h-[44px] rounded-xl border border-zinc-700 bg-zinc-800 px-3 text-xs font-medium text-red-300 hover:bg-red-950/60 disabled:opacity-35 whitespace-nowrap"
                        >
                          Remove
                        </button>
                      </div>
                    </div>

                    {selectedKeyframes.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {selectedKeyframes.map((kf) => {
                          const isCurr = Math.round(kf.frame) === Math.round(timeline.currentFrame);
                          return (
                            <button
                              key={kf.frame}
                              type="button"
                              onClick={() =>
                                onUpdateTimeline({ playing: false, currentFrame: kf.frame })
                              }
                              className={`min-h-[38px] rounded-lg border px-2.5 text-xs font-mono-nums font-semibold ${
                                isCurr
                                  ? 'border-[#e87d0d] bg-[#e87d0d]/20 text-[#fbbf24]'
                                  : 'border-zinc-700 bg-[#1b1b1f] text-zinc-300 hover:border-zinc-500'
                              }`}
                            >
                              F{kf.frame}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[11px] text-zinc-400">
                        Position or rotate {selectedObject.name}, scrub to a frame, and tap Insert
                        Keyframe to animate it.
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="py-2 text-center text-xs text-zinc-400">
                    Select an object to view or add animation keyframes.
                  </p>
                )}
              </div>
            )}

            {/* TAB 8: WORLD, LIGHTING, CAMERA EXPOSURE & FOV */}
            {activeTab === 'world' && (
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2">
                  <button
                    type="button"
                    onClick={() => onUpdateWorld({ turntableSpin: !world.turntableSpin })}
                    className={`flex min-h-[44px] items-center gap-2 rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      world.turntableSpin
                        ? 'bg-[#e87d0d] text-zinc-950'
                        : 'bg-zinc-800 text-zinc-100 hover:bg-zinc-700'
                    }`}
                  >
                    {world.turntableSpin ? (
                      <Pause className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    <span>{world.turntableSpin ? 'Pause Turntable' : 'Play Turntable'}</span>
                  </button>

                  <label className="flex flex-1 min-w-[160px] items-center gap-3 pl-2">
                    <span className="text-xs text-zinc-400 whitespace-nowrap">Speed</span>
                    <input
                      type="range"
                      min={1}
                      max={24}
                      step={1}
                      value={world.turntableRpm}
                      onChange={(e) =>
                        onUpdateWorld({ turntableRpm: parseInt(e.target.value, 10) })
                      }
                      className="flex-1"
                    />
                    <span className="text-xs text-zinc-300 font-mono-nums whitespace-nowrap">
                      {world.turntableRpm} RPM
                    </span>
                  </label>
                </div>

                <div>
                  <span className="mb-2 block text-xs font-medium text-zinc-400">
                    Camera Viewpoint Presets
                  </span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {(
                      [
                        { id: 'perspective', label: 'Persp' },
                        { id: 'front', label: 'Front' },
                        { id: 'right', label: 'Right' },
                        { id: 'top', label: 'Top' },
                        { id: 'frame', label: 'Frame' },
                      ] as const
                    ).map((cam) => (
                      <button
                        key={cam.id}
                        type="button"
                        onClick={() => onCameraPreset(cam.id)}
                        className="min-h-[44px] rounded-xl border border-zinc-800 bg-[#242429] text-xs font-medium text-zinc-200 hover:border-[#e87d0d]/60 hover:bg-[#2c2c32]"
                      >
                        {cam.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="mb-2 block text-xs font-medium text-zinc-400">
                    Studio Lighting Rig
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {(Object.keys(LIGHTING_RIG_PRESETS) as LightingPreset[]).map((presetKey) => {
                      const active = world.lightingPreset === presetKey;
                      return (
                        <button
                          key={presetKey}
                          type="button"
                          onClick={() => onApplyLightingPreset(presetKey)}
                          className={`min-h-[44px] rounded-xl border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'border-[#e87d0d] bg-[#e87d0d]/15 text-[#fbbf24]'
                              : 'border-zinc-800 bg-[#242429] text-zinc-300'
                          }`}
                        >
                          {LIGHTING_RIG_PRESETS[presetKey].label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1.5 rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-300">Key Light Strength</span>
                      <span className="text-zinc-400 font-mono-nums">
                        {world.keyIntensity.toFixed(1)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={5}
                      step={0.1}
                      value={world.keyIntensity}
                      onChange={(e) =>
                        onUpdateWorld({ keyIntensity: parseFloat(e.target.value) })
                      }
                    />
                  </label>

                  <label className="flex flex-col gap-1.5 rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-300">Rim Light Strength</span>
                      <span className="text-zinc-400 font-mono-nums">
                        {world.rimIntensity.toFixed(1)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={4}
                      step={0.1}
                      value={world.rimIntensity}
                      onChange={(e) =>
                        onUpdateWorld({ rimIntensity: parseFloat(e.target.value) })
                      }
                    />
                  </label>

                  <label className="flex flex-col gap-1.5 rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-300">Tone Exposure</span>
                      <span className="text-zinc-400 font-mono-nums">
                        {(world.exposure ?? 1.1).toFixed(2)} EV
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.4}
                      max={2.2}
                      step={0.05}
                      value={world.exposure ?? 1.1}
                      onChange={(e) =>
                        onUpdateWorld({ exposure: parseFloat(e.target.value) })
                      }
                    />
                  </label>

                  <label className="flex flex-col gap-1.5 rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-300">Camera Focal FOV</span>
                      <span className="text-zinc-400 font-mono-nums">
                        {(world.fov ?? 42).toFixed(0)}°
                      </span>
                    </div>
                    <input
                      type="range"
                      min={24}
                      max={75}
                      step={1}
                      value={world.fov ?? 42}
                      onChange={(e) =>
                        onUpdateWorld({ fov: parseInt(e.target.value, 10) })
                      }
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateWorld({ showGrid: !world.showGrid })}
                    className={`min-h-[44px] flex-1 rounded-xl border px-3 text-xs font-medium whitespace-nowrap ${
                      world.showGrid
                        ? 'border-[#e87d0d] bg-[#e87d0d]/15 text-[#fbbf24]'
                        : 'border-zinc-800 bg-[#242429] text-zinc-300'
                    }`}
                  >
                    Floor Grid: {world.showGrid ? 'On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateWorld({ showAxes: !world.showAxes })}
                    className={`min-h-[44px] flex-1 rounded-xl border px-3 text-xs font-medium whitespace-nowrap ${
                      world.showAxes
                        ? 'border-[#e87d0d] bg-[#e87d0d]/15 text-[#fbbf24]'
                        : 'border-zinc-800 bg-[#242429] text-zinc-300'
                    }`}
                  >
                    World Axes: {world.showAxes ? 'On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateWorld({
                        bgTone:
                          world.bgTone === 'dark'
                            ? 'mid'
                            : world.bgTone === 'mid'
                            ? 'studio'
                            : 'dark',
                      })
                    }
                    className="min-h-[44px] flex-1 rounded-xl border border-zinc-800 bg-[#242429] px-3 text-xs font-medium text-zinc-200 whitespace-nowrap"
                  >
                    Backdrop:{' '}
                    {world.bgTone === 'dark'
                      ? 'Obsidian'
                      : world.bgTone === 'mid'
                      ? 'Slate'
                      : 'Studio'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Fixed Thumb-Zone Bottom Navigation Bar (56px height) */}
      <nav
        aria-label="Studio tools"
        className="pointer-events-auto grid h-14 w-full sm:max-w-[900px] grid-cols-8 items-center border-t border-zinc-800 bg-[#18181b] sm:rounded-t-2xl sm:border-x"
      >
        {DOCK_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(active ? null : tab.id)}
              className={`flex h-full min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 transition-colors ${
                active ? 'text-[#e87d0d]' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab.icon}
              <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
