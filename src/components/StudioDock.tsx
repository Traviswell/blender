import React, { useRef, useState } from 'react';
import {
  ArrowDownToLine,
  BookOpen,
  Bot,
  Box,
  Brush,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  Cloud,
  Copy,
  Crosshair,
  Download,
  Eye,
  EyeOff,
  FileUp,
  Film,
  FlipHorizontal2,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  KeyRound,
  Layers,
  Lightbulb,
  LogIn,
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
  Share2,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Undo2,
  Video,
  X,
} from 'lucide-react';
import {
  AnimationPresetId,
  CameraPreset,
  CapturedMediaItem,
  DockTab,
  InteractionMode,
  LightingPreset,
  MaterialConfig,
  McpStatusInfo,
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
import type { CloudAnimationRecord, CloudSceneRecord } from '../lib/firestoreStore';
import { ANIMATION_PRESETS } from '../engine/animationEngine';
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
  captures: CapturedMediaItem[];
  isRecording: boolean;
  recordingSeconds: number;
  copiedPose: {
    position: [number, number, number];
    rotation: [number, number, number];
    scale: [number, number, number];
  } | null;
  mcpStatus: McpStatusInfo | null;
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
  onApplyAnimationPreset: (preset: AnimationPresetId) => void;
  onReverseAnimation: () => void;
  onScaleAnimationSpeed: (factor: number) => void;
  onClearObjectAnimation: () => void;
  onCopyCurrentPose: () => void;
  onPastePoseAtFrame: () => void;
  onExportAnimationJSON: () => void;
  onImportAnimationJSON: (file: File) => Promise<void>;
  onExportAnimatedGLB: () => void;
  onCapturePhoto: () => void;
  onToggleVideoRecord: () => void;
  onRecordAnimationVideo: () => void;
  onDeleteCapture: (id: string) => void;
  onTestMcpAgent: (action?: 'bounce' | 'spin' | 'gold') => Promise<void>;
  onRefreshMcpInfo: () => void;
  onUpdateWorld: (patch: Partial<WorldSettings>) => void;
  onApplyLightingPreset: (preset: LightingPreset) => void;
  onCameraPreset: (preset: CameraPreset | 'frame') => void;
  isSignedIn: boolean;
  authBusy?: boolean;
  cloudScenes: CloudSceneRecord[];
  cloudAnimations: CloudAnimationRecord[];
  cloudSyncing?: boolean;
  cloudError?: string | null;
  onSignIn: () => void;
  onSaveCloudScene: (title?: string) => Promise<void>;
  onLoadCloudScene: (record: CloudSceneRecord) => void;
  onDeleteCloudScene: (sceneId: string) => Promise<void>;
  onSaveCloudAnimation: (name?: string) => Promise<void>;
  onLoadCloudAnimation: (record: CloudAnimationRecord) => void;
  onDeleteCloudAnimation: (animId: string) => Promise<void>;
}

const DOCK_TABS: Array<{ id: DockTab; label: string; icon: React.ReactNode }> = [
  { id: 'scene', label: 'Start', icon: <Layers className="h-4 w-4 sm:h-5 sm:w-5" /> },
  { id: 'transform', label: 'Move', icon: <Move className="h-4 w-4 sm:h-5 sm:w-5" /> },
  { id: 'edit', label: 'Shape', icon: <Crosshair className="h-4 w-4 sm:h-5 sm:w-5" /> },
  { id: 'sculpt', label: 'Sculpt', icon: <Brush className="h-4 w-4 sm:h-5 sm:w-5" /> },
  { id: 'material', label: 'Paint', icon: <Palette className="h-4 w-4 sm:h-5 sm:w-5" /> },
  { id: 'modifiers', label: 'Effects', icon: <Sliders className="h-4 w-4 sm:h-5 sm:w-5" /> },
  { id: 'timeline', label: 'Animate', icon: <Film className="h-4 w-4 sm:h-5 sm:w-5" /> },
  { id: 'captures', label: 'Photos', icon: <ImageIcon className="h-4 w-4 sm:h-5 sm:w-5" /> },
  { id: 'mcp', label: 'AI Agent', icon: <Bot className="h-4 w-4 sm:h-5 sm:w-5" /> },
  { id: 'world', label: 'Stage', icon: <Globe className="h-4 w-4 sm:h-5 sm:w-5" /> },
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
  captures,
  isRecording,
  recordingSeconds,
  copiedPose,
  mcpStatus,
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
  onApplyAnimationPreset,
  onReverseAnimation,
  onScaleAnimationSpeed,
  onClearObjectAnimation,
  onCopyCurrentPose,
  onPastePoseAtFrame,
  onExportAnimationJSON,
  onImportAnimationJSON,
  onExportAnimatedGLB,
  onCapturePhoto,
  onToggleVideoRecord,
  onRecordAnimationVideo,
  onDeleteCapture,
  onTestMcpAgent,
  onRefreshMcpInfo,
  onUpdateWorld,
  onApplyLightingPreset,
  onCameraPreset,
  isSignedIn,
  authBusy = false,
  cloudScenes,
  cloudAnimations,
  cloudSyncing = false,
  cloudError = null,
  onSignIn,
  onSaveCloudScene,
  onLoadCloudScene,
  onDeleteCloudScene,
  onSaveCloudAnimation,
  onLoadCloudAnimation,
  onDeleteCloudAnimation,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const projectInputRef = useRef<HTMLInputElement | null>(null);
  const animInputRef = useRef<HTMLInputElement | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [animError, setAnimError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [testingMcp, setTestingMcp] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [showAdvancedPaint, setShowAdvancedPaint] = useState(false);
  const [showMoreAnim, setShowMoreAnim] = useState(false);
  const [cloudSceneTitle, setCloudSceneTitle] = useState('');
  const [cloudAnimName, setCloudAnimName] = useState('');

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

  const handleAnimationFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAnimError(null);
    try {
      await onImportAnimationJSON(file);
    } catch (err) {
      setAnimError(err instanceof Error ? err.message : 'Invalid animation JSON file');
    }
  };

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard blocked in non-HTTPS contexts
    }
  };

  const shareMediaItem = async (item: CapturedMediaItem) => {
    try {
      const ext = item.kind === 'photo' ? 'png' : item.mimeType.includes('mp4') ? 'mp4' : 'webm';
      const file = new File([item.blob], `${item.id}.${ext}`, { type: item.mimeType });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: item.title, files: [file] });
        return;
      }
    } catch {
      // Fallback to direct download below
    }
    const a = document.createElement('a');
    a.href = item.url;
    a.download = `${item.id}.${item.kind === 'photo' ? 'png' : item.mimeType.includes('mp4') ? 'mp4' : 'webm'}`;
    a.click();
  };

  const originUrl =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const mcpEndpointUrl = `${originUrl}${mcpStatus?.endpointPath ?? '/mcp'}`;
  const sseEndpointUrl = `${originUrl}${mcpStatus?.ssePath ?? '/sse'}`;
  const openApiUrl = `${originUrl}${mcpStatus?.openApiPath ?? '/openapi.json'}`;
  const restToolUrl = `${originUrl}${mcpStatus?.restToolPath ?? '/api/connector/tool'}`;
  const mcpDiscoveryUrl = `${originUrl}/.well-known/mcp.json`;
  const mcpConfigJson = JSON.stringify(
    {
      mcpServers: {
        'blender-web-studio': {
          type: 'http',
          url: mcpEndpointUrl,
        },
      },
    },
    null,
    2
  );
  const restCurlSnippet = `curl -X POST ${restToolUrl} -H "Content-Type: application/json" -d '{"tool":"apply_animation_preset","arguments":{"preset":"bounce_drop","name":"Runaway Cow","play":true}}'`;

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
            {/* TAB 1: START, STARTER SCENES, 3D OBJECTS & PROJECT I/O */}
            {activeTab === 'scene' && (
              <div className="space-y-4">
                <p className="text-xs text-zinc-400">
                  Pick a ready-made starter scene below or tap + to drop a Cow, Police Car, or 3D shape into your world.
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-300">
                    Quick Project Files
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
                      <span>Reset Chase</span>
                    </button>
                  </div>
                </div>

                {importError && (
                  <p className="rounded-xl bg-red-950/60 px-3 py-2 text-xs text-red-300">
                    {importError}
                  </p>
                )}

                <div>
                  <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Starter Scenes
                  </span>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {SCENE_TEMPLATES.map((tpl) => {
                      const isFeatured = tpl.id === 'cow_chase';
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => onApplyTemplate(tpl.id)}
                          className={`flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                            isFeatured
                              ? 'border-[#e87d0d]/70 bg-[#e87d0d]/15 text-[#fbbf24] hover:bg-[#e87d0d]/25'
                              : 'border-zinc-800 bg-[#222227] text-zinc-200 hover:border-[#e87d0d]/60 hover:bg-[#2a2a30]'
                          }`}
                        >
                          {isFeatured && <Sparkles className="h-3.5 w-3.5 text-[#e87d0d]" />}
                          <span>{tpl.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Cloud Scenes Sync Card */}
                <div className="rounded-xl border border-zinc-800 bg-[#242429] p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-200">
                      <Cloud className="h-4 w-4 text-sky-400" />
                      <span>Cloud Scenes</span>
                    </div>
                    {!isSignedIn ? (
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={onSignIn}
                        className="flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 px-3 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-50 whitespace-nowrap"
                      >
                        <LogIn className="h-3.5 w-3.5" />
                        <span>{authBusy ? 'Signing In…' : 'Sign In to Save'}</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={cloudSceneTitle}
                          onChange={(e) => setCloudSceneTitle(e.target.value)}
                          placeholder="Scene name…"
                          maxLength={60}
                          className="min-h-[36px] w-32 sm:w-40 rounded-lg border border-zinc-700 bg-[#18181b] px-2.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#e87d0d] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={cloudSyncing}
                          onClick={() => {
                            const name = cloudSceneTitle.trim() || undefined;
                            setCloudSceneTitle('');
                            void onSaveCloudScene(name);
                          }}
                          className="flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#e87d0d] px-3 text-xs font-semibold text-zinc-950 hover:bg-[#f58c1f] disabled:opacity-50 whitespace-nowrap"
                        >
                          <Save className="h-3.5 w-3.5" />
                          <span>{cloudSyncing ? 'Saving…' : 'Save Cloud'}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {cloudError && (
                    <p className="rounded-lg bg-red-950/60 px-2.5 py-1.5 text-[11px] text-red-300">
                      {cloudError}
                    </p>
                  )}

                  {isSignedIn && cloudScenes.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {cloudScenes.slice(0, 6).map((rec) => (
                        <div
                          key={rec.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-[#1b1b1f] px-2.5 py-1.5"
                        >
                          <button
                            type="button"
                            onClick={() => onLoadCloudScene(rec)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="truncate text-xs font-medium text-zinc-100 hover:text-[#fbbf24]">
                              {rec.title}
                            </div>
                            <div className="text-[10px] text-zinc-400 font-mono-nums">
                              {rec.objects.length} objects
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteCloudScene(rec.id)}
                            aria-label={`Delete ${rec.title}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-950/60 hover:text-red-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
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
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2">
                  <span className="text-xs text-zinc-400">
                    {timeline.playing
                      ? 'Playback is running — pause to drag the red/green/blue 3D arrows.'
                      : 'Tap any object in 3D, then drag the colored arrows to move, turn, or resize.'}
                  </span>
                  {timeline.playing && (
                    <button
                      type="button"
                      onClick={() => onUpdateTimeline({ playing: false })}
                      className="flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#e87d0d] px-3 text-xs font-semibold text-zinc-950 whitespace-nowrap"
                    >
                      <Pause className="h-3.5 w-3.5" />
                      <span>Pause to Drag Arrows</span>
                    </button>
                  )}
                </div>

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
                      <p className="text-xs text-zinc-400">
                        Tap a 1-tap look or pick a color for {selectedObject.name}.
                      </p>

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

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <label className="flex min-h-[44px] items-center justify-between rounded-xl border border-zinc-800 bg-[#242429] px-3">
                          <span className="text-xs text-zinc-200 font-medium">Main Color</span>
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

                        <button
                          type="button"
                          onClick={() => setShowAdvancedPaint((v) => !v)}
                          className="flex min-h-[44px] items-center justify-between rounded-xl border border-zinc-800 bg-[#242429] px-3 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                        >
                          <span>Shine, Glass &amp; Texture Options</span>
                          {showAdvancedPaint ? (
                            <ChevronUp className="h-4 w-4 text-zinc-400" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-zinc-400" />
                          )}
                        </button>
                      </div>

                      {showAdvancedPaint && (
                        <div className="space-y-3 rounded-2xl border border-zinc-800/90 bg-[#1e1e23] p-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                                {selectedObject.material.flatShading ? 'Flat Facets' : 'Smooth'}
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
                              Surface Pattern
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
                                  label: 'Glow Power',
                                  min: 0,
                                  max: 2.5,
                                  step: 0.05,
                                  fallback: 0,
                                },
                                {
                                  key: 'transmission',
                                  label: 'Glass Transparency',
                                  min: 0,
                                  max: 0.95,
                                  step: 0.02,
                                  fallback: 0,
                                },
                                {
                                  key: 'ior',
                                  label: 'Glass Refraction',
                                  min: 1.1,
                                  max: 2.3,
                                  step: 0.02,
                                  fallback: 1.5,
                                },
                                {
                                  key: 'textureRepeat',
                                  label: 'Pattern Scale',
                                  min: 1,
                                  max: 8,
                                  step: 0.5,
                                  fallback: 2,
                                },
                                {
                                  key: 'bumpScale',
                                  label: 'Surface Bump',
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
                        </div>
                      )}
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

            {/* TAB 7: EASY ANIMATION STUDIO + IMPORT/EXPORT */}
            {activeTab === 'timeline' && (
              <div className="space-y-3.5">
                <input
                  ref={animInputRef}
                  type="file"
                  accept=".bwa.json,.json"
                  onChange={handleAnimationFileChange}
                  className="hidden"
                />

                {/* Step 1: Transport, Auto-Record & Quick Video Capture */}
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-zinc-400">
                    1. Play, Auto-Record Moves &amp; Save Video
                  </span>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-[#242429] p-2">
                    <div className="flex flex-wrap items-center gap-1.5">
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
                        onClick={() => onUpdateTimeline({ autoKey: !timeline.autoKey })}
                        title="Automatically save a keyframe whenever you move, turn, or resize"
                        className={`min-h-[44px] rounded-xl border px-3 text-xs font-medium whitespace-nowrap ${
                          timeline.autoKey
                            ? 'border-red-500 bg-red-500/15 text-red-300 font-semibold'
                            : 'border-zinc-800 bg-[#1b1b1f] text-zinc-300'
                        }`}
                      >
                        Auto-Record: {timeline.autoKey ? 'On' : 'Off'}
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
                      <button
                        type="button"
                        onClick={isRecording ? onToggleVideoRecord : onRecordAnimationVideo}
                        className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
                          isRecording
                            ? 'bg-red-600 text-white'
                            : 'bg-rose-500/20 border border-rose-500/40 text-rose-200 hover:bg-rose-500/30'
                        }`}
                      >
                        <Video className="h-3.5 w-3.5" />
                        <span>
                          {isRecording ? `Stop (${recordingSeconds.toFixed(1)}s)` : 'Record Video'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={onCapturePhoto}
                        className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800 px-3 text-xs font-medium text-zinc-200 hover:bg-zinc-700 whitespace-nowrap"
                      >
                        <Camera className="h-3.5 w-3.5 text-[#e87d0d]" />
                        <span>Photo</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Step 2: One-Tap Animation Presets */}
                {selectedObject && (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-xs font-medium text-zinc-400">
                        2. Pick a 1-Tap Motion ({selectedObject.name})
                      </span>
                      <div className="flex items-center gap-1">
                        {[60, 120, 240].map((len) => (
                          <button
                            key={len}
                            type="button"
                            onClick={() => onUpdateTimeline({ totalFrames: len })}
                            className={`min-h-[30px] rounded-lg px-2 text-[11px] font-mono-nums ${
                              timeline.totalFrames === len
                                ? 'bg-zinc-100 text-zinc-950 font-semibold'
                                : 'bg-zinc-800 text-zinc-400'
                            }`}
                          >
                            {len}f
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {ANIMATION_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => onApplyAnimationPreset(preset.id)}
                          className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-zinc-800 bg-[#242429] px-3 text-xs font-medium text-zinc-200 hover:border-[#e87d0d]/70 hover:bg-[#2c2c33] whitespace-nowrap shrink-0"
                        >
                          <Sparkles className="h-3.5 w-3.5 text-[#e87d0d]" />
                          <span>{preset.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Step 3: Scrubber + Keyframe Marker + Export */}
                <div className="space-y-2 rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-zinc-300 font-medium">3. Timeline Scrubber</span>
                    <div className="flex items-center gap-2">
                      <span className="text-zinc-200 font-mono-nums">
                        Frame {timeline.currentFrame} / {timeline.totalFrames}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowMoreAnim((v) => !v)}
                        className="flex min-h-[32px] items-center gap-1 rounded-lg bg-zinc-800 px-2.5 text-[11px] font-medium text-zinc-200 hover:bg-zinc-700 whitespace-nowrap"
                      >
                        <span>More Tools</span>
                        {showMoreAnim ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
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
                    className="w-full"
                  />
                  {selectedObject && selectedKeyframes.length > 0 && (
                    <div className="relative h-5 w-full rounded-lg bg-[#18181b] border border-zinc-800/80">
                      {selectedKeyframes.map((kf) => {
                        const pct =
                          timeline.totalFrames > 1
                            ? ((kf.frame - 1) / (timeline.totalFrames - 1)) * 100
                            : 0;
                        const isCurr = Math.round(kf.frame) === Math.round(timeline.currentFrame);
                        return (
                          <button
                            key={kf.frame}
                            type="button"
                            onClick={() =>
                              onUpdateTimeline({ playing: false, currentFrame: kf.frame })
                            }
                            style={{ left: `calc(${Math.min(98, Math.max(2, pct))}% - 6px)` }}
                            title={`Jump to Frame ${kf.frame}`}
                            className={`absolute top-1 h-3 w-3 rotate-45 rounded-[2px] transition-transform ${
                              isCurr
                                ? 'bg-[#fbbf24] scale-125'
                                : 'bg-[#e87d0d] hover:scale-110'
                            }`}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>

                {selectedObject ? (
                  <div className="space-y-2.5 rounded-xl border border-zinc-800 bg-[#242429] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-zinc-200">
                        {selectedObject.name} Stops ({selectedKeyframes.length})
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
                          className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700 disabled:opacity-35"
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
                          className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700 disabled:opacity-35"
                        >
                          <SkipForward className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={onInsertKeyframe}
                          className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#e87d0d] px-3 text-xs font-semibold text-zinc-950 whitespace-nowrap"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          <span>Mark Frame</span>
                        </button>
                        <button
                          type="button"
                          disabled={!hasKeyframeAtCurrent}
                          onClick={() => onDeleteKeyframe(timeline.currentFrame)}
                          className="min-h-[40px] rounded-xl border border-zinc-700 bg-zinc-800 px-3 text-xs font-medium text-red-300 hover:bg-red-950/60 disabled:opacity-35 whitespace-nowrap"
                        >
                          Remove
                        </button>
                      </div>
                    </div>

                    {showMoreAnim && (
                      <div className="space-y-2.5 border-t border-zinc-800 pt-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1">
                            {(['smooth', 'linear', 'bounce'] as const).map((easeVal) => (
                              <button
                                key={easeVal}
                                type="button"
                                onClick={() => onUpdateTimeline({ easing: easeVal })}
                                className={`min-h-[34px] rounded-lg px-2.5 text-[11px] font-medium capitalize ${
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
                                className={`min-h-[34px] rounded-lg px-2.5 text-[11px] font-mono-nums font-medium ${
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

                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={onCopyCurrentPose}
                            className="min-h-[38px] rounded-xl border border-zinc-700 bg-[#1b1b1f] px-2.5 text-xs text-zinc-200 hover:bg-zinc-800 whitespace-nowrap"
                          >
                            Copy Pose
                          </button>
                          <button
                            type="button"
                            disabled={!copiedPose}
                            onClick={onPastePoseAtFrame}
                            className="min-h-[38px] rounded-xl border border-zinc-700 bg-[#1b1b1f] px-2.5 text-xs text-zinc-200 hover:bg-zinc-800 disabled:opacity-35 whitespace-nowrap"
                          >
                            Paste Pose
                          </button>
                          <button
                            type="button"
                            disabled={selectedKeyframes.length < 2}
                            onClick={onReverseAnimation}
                            className="min-h-[38px] rounded-xl border border-zinc-700 bg-[#1b1b1f] px-2.5 text-xs text-zinc-200 hover:bg-zinc-800 disabled:opacity-35 whitespace-nowrap"
                          >
                            Reverse
                          </button>
                          <button
                            type="button"
                            disabled={selectedKeyframes.length < 2}
                            onClick={() => onScaleAnimationSpeed(1.5)}
                            className="min-h-[38px] rounded-xl border border-zinc-700 bg-[#1b1b1f] px-2.5 text-xs text-zinc-200 hover:bg-zinc-800 disabled:opacity-35 whitespace-nowrap"
                          >
                            Slower
                          </button>
                          <button
                            type="button"
                            disabled={selectedKeyframes.length < 2}
                            onClick={() => onScaleAnimationSpeed(0.67)}
                            className="min-h-[38px] rounded-xl border border-zinc-700 bg-[#1b1b1f] px-2.5 text-xs text-zinc-200 hover:bg-zinc-800 disabled:opacity-35 whitespace-nowrap"
                          >
                            Faster
                          </button>
                          <button
                            type="button"
                            disabled={selectedKeyframes.length === 0}
                            onClick={onClearObjectAnimation}
                            className="min-h-[38px] rounded-xl border border-zinc-700 bg-[#1b1b1f] px-2.5 text-xs text-red-300 hover:bg-red-950/50 disabled:opacity-35 whitespace-nowrap"
                          >
                            Clear Track
                          </button>
                        </div>

                        {selectedKeyframes.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {selectedKeyframes.map((kf) => {
                              const isCurr =
                                Math.round(kf.frame) === Math.round(timeline.currentFrame);
                              return (
                                <button
                                  key={kf.frame}
                                  type="button"
                                  onClick={() =>
                                    onUpdateTimeline({ playing: false, currentFrame: kf.frame })
                                  }
                                  className={`min-h-[36px] rounded-lg border px-2.5 text-xs font-mono-nums font-semibold ${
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
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="py-2 text-center text-xs text-zinc-400">
                    Tap any object in 3D to animate or pick a motion preset.
                  </p>
                )}

                {animError && (
                  <p className="rounded-xl bg-red-950/60 px-3 py-2 text-xs text-red-300">
                    {animError}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onExportAnimationJSON}
                    className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-[#242429] px-3 text-xs font-medium text-zinc-100 hover:bg-zinc-800 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5 text-amber-400" />
                    <span>Export Anim (.bwa.json)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => animInputRef.current?.click()}
                    className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-[#242429] px-3 text-xs font-medium text-zinc-100 hover:bg-zinc-800 whitespace-nowrap"
                  >
                    <FileUp className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Import Anim (.bwa.json)</span>
                  </button>
                  <button
                    type="button"
                    onClick={onExportAnimatedGLB}
                    className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-[#242429] px-3 text-xs font-medium text-zinc-100 hover:bg-zinc-800 whitespace-nowrap"
                  >
                    <Box className="h-3.5 w-3.5 text-sky-400" />
                    <span>Export 3D + Anim (.glb)</span>
                  </button>
                </div>

                {/* Cloud Animation Clips */}
                <div className="rounded-xl border border-zinc-800 bg-[#242429] p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-200">
                      <Cloud className="h-4 w-4 text-sky-400" />
                      <span>Cloud Animation Library</span>
                    </div>
                    {!isSignedIn ? (
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={onSignIn}
                        className="flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 px-3 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-50 whitespace-nowrap"
                      >
                        <LogIn className="h-3.5 w-3.5" />
                        <span>Sign In to Save Clips</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={cloudAnimName}
                          onChange={(e) => setCloudAnimName(e.target.value)}
                          placeholder="Clip name…"
                          maxLength={60}
                          className="min-h-[36px] w-32 sm:w-40 rounded-lg border border-zinc-700 bg-[#18181b] px-2.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#e87d0d] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={cloudSyncing}
                          onClick={() => {
                            const clipName = cloudAnimName.trim() || undefined;
                            setCloudAnimName('');
                            void onSaveCloudAnimation(clipName);
                          }}
                          className="flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#e87d0d] px-3 text-xs font-semibold text-zinc-950 hover:bg-[#f58c1f] disabled:opacity-50 whitespace-nowrap"
                        >
                          <Save className="h-3.5 w-3.5" />
                          <span>Save Clip</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {isSignedIn && cloudAnimations.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {cloudAnimations.slice(0, 8).map((clip) => (
                        <div
                          key={clip.id}
                          className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-[#1b1b1f] pl-2.5 pr-1 py-1"
                        >
                          <button
                            type="button"
                            onClick={() => onLoadCloudAnimation(clip)}
                            className="text-xs font-medium text-zinc-100 hover:text-[#fbbf24] whitespace-nowrap"
                          >
                            {clip.name}
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteCloudAnimation(clip.id)}
                            aria-label={`Delete ${clip.name}`}
                            className="flex h-6 w-6 items-center justify-center rounded text-zinc-500 hover:bg-red-950/60 hover:text-red-300"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 8: PHOTOS & VIDEOS CAPTURES GALLERY */}
            {activeTab === 'captures' && (
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onCapturePhoto}
                    className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#e87d0d] px-3.5 text-xs font-semibold text-zinc-950 hover:bg-[#f58c1f] whitespace-nowrap"
                  >
                    <Camera className="h-4 w-4" />
                    <span>Save Photo (.png)</span>
                  </button>
                  <button
                    type="button"
                    onClick={onRecordAnimationVideo}
                    disabled={isRecording}
                    className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/20 px-3.5 text-xs font-semibold text-rose-100 hover:bg-rose-500/30 disabled:opacity-45 whitespace-nowrap"
                  >
                    <Video className="h-4 w-4 text-rose-300" />
                    <span>Record Animation Video</span>
                  </button>
                  <button
                    type="button"
                    onClick={onToggleVideoRecord}
                    className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap ${
                      isRecording
                        ? 'bg-red-600 text-white'
                        : 'border border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
                    }`}
                  >
                    {isRecording ? (
                      <>
                        <Square className="h-3.5 w-3.5 fill-current" />
                        <span>Stop ({recordingSeconds.toFixed(1)}s)</span>
                      </>
                    ) : (
                      <>
                        <Video className="h-4 w-4" />
                        <span>Freehand Rec</span>
                      </>
                    )}
                  </button>
                </div>

                {captures.length === 0 ? (
                  <div className="rounded-xl border border-zinc-800 bg-[#242429] px-4 py-6 text-center text-xs text-zinc-400">
                    Snap a Photo or Record an Animation Video to preview, download, or share your 3D
                    renders to Android Photos and social apps.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {captures.map((item) => (
                      <div
                        key={item.id}
                        className="overflow-hidden rounded-xl border border-zinc-800 bg-[#242429]"
                      >
                        <div className="aspect-video w-full bg-[#141417]">
                          {item.kind === 'photo' ? (
                            <img
                              src={item.url}
                              alt={item.title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <video
                              src={item.url}
                              controls
                              playsInline
                              loop
                              className="h-full w-full object-cover"
                            />
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2 px-3 py-2">
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-zinc-100">
                              {item.title}
                            </div>
                            <div className="text-[11px] text-zinc-400 font-mono-nums">
                              {item.kind === 'photo' ? 'PNG' : item.mimeType.includes('mp4') ? 'MP4' : 'WEBM'}
                              {' · '}
                              {(item.sizeBytes / 1024).toFixed(0)} KB
                              {item.durationSec ? ` · ${item.durationSec}s` : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <a
                              href={item.url}
                              download={`${item.id}.${
                                item.kind === 'photo'
                                  ? 'png'
                                  : item.mimeType.includes('mp4')
                                  ? 'mp4'
                                  : 'webm'
                              }`}
                              aria-label={`Download ${item.title}`}
                              className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
                            >
                              <Download className="h-4 w-4" />
                            </a>
                            <button
                              type="button"
                              onClick={() => void shareMediaItem(item)}
                              aria-label={`Share ${item.title}`}
                              className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-800 text-sky-300 hover:bg-zinc-700"
                            >
                              <Share2 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteCapture(item.id)}
                              aria-label={`Delete ${item.title}`}
                              className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-950/60 text-red-300 hover:bg-red-900/60"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 9: UNIVERSAL AI CUSTOM CONNECTOR (MCP / SSE / OPENAPI / REST) */}
            {activeTab === 'mcp' && (
              <div className="space-y-3.5">
                <p className="text-xs text-zinc-400">
                  Connect ChatGPT Custom Actions, Claude, Gemini Extensions, Cursor, Windsurf, n8n, or any HTTP AI agent live to this 3D studio.
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2.5">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
                      <Bot className="h-4 w-4 text-[#e87d0d]" />
                      <span>Universal AI Connector</span>
                    </div>
                    <div className="text-[11px] text-zinc-400 font-mono-nums">
                      {mcpStatus
                        ? `${mcpStatus.connectedViewports} viewport(s) · ${mcpStatus.activeSessions} agent session(s) · ${mcpStatus.tools.length} tools`
                        : 'Preparing connector endpoints…'}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={testingMcp}
                      onClick={async () => {
                        setTestingMcp(true);
                        try {
                          await onTestMcpAgent('bounce');
                        } finally {
                          setTestingMcp(false);
                        }
                      }}
                      className="min-h-[40px] rounded-xl bg-[#e87d0d] px-3 text-xs font-semibold text-zinc-950 hover:bg-[#f58c1f] disabled:opacity-50 whitespace-nowrap"
                    >
                      {testingMcp ? 'Running…' : 'AI: Bounce Selected'}
                    </button>
                    <button
                      type="button"
                      disabled={testingMcp}
                      onClick={async () => {
                        setTestingMcp(true);
                        try {
                          await onTestMcpAgent('spin');
                        } finally {
                          setTestingMcp(false);
                        }
                      }}
                      className="min-h-[40px] rounded-xl border border-zinc-700 bg-zinc-800 px-3 text-xs font-medium text-zinc-100 hover:bg-zinc-700 disabled:opacity-50 whitespace-nowrap"
                    >
                      AI: 360° Spin
                    </button>
                    <button
                      type="button"
                      disabled={testingMcp}
                      onClick={async () => {
                        setTestingMcp(true);
                        try {
                          await onTestMcpAgent('gold');
                        } finally {
                          setTestingMcp(false);
                        }
                      }}
                      className="min-h-[40px] rounded-xl border border-zinc-700 bg-zinc-800 px-3 text-xs font-medium text-zinc-100 hover:bg-zinc-700 disabled:opacity-50 whitespace-nowrap"
                    >
                      AI: Paint Gold
                    </button>
                    <button
                      type="button"
                      onClick={onRefreshMcpInfo}
                      className="min-h-[40px] rounded-xl border border-zinc-700 bg-[#1b1b1f] px-2.5 text-xs text-zinc-300 hover:bg-zinc-800 whitespace-nowrap"
                    >
                      Refresh
                    </button>
                  </div>
                </div>

                {/* Universal Endpoint Matrix */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    {
                      key: 'mcp',
                      title: 'MCP Streamable HTTP (Claude, Cursor, ChatGPT MCP)',
                      value: mcpEndpointUrl,
                    },
                    {
                      key: 'sse',
                      title: 'MCP Legacy SSE (Claude Desktop, n8n, LangChain)',
                      value: sseEndpointUrl,
                    },
                    {
                      key: 'openapi',
                      title: 'OpenAPI 3.1 Schema (ChatGPT Actions, Gemini)',
                      value: openApiUrl,
                    },
                    {
                      key: 'discovery',
                      title: 'Universal Connector Discovery (.well-known/mcp.json)',
                      value: mcpDiscoveryUrl,
                    },
                  ].map((ep) => (
                    <div
                      key={ep.key}
                      className="rounded-xl border border-zinc-800 bg-[#242429] p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-medium text-zinc-300">
                          {ep.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => void copyText(ep.key, ep.value)}
                          className="flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg bg-zinc-800 px-2.5 text-[11px] font-medium text-zinc-200 hover:bg-zinc-700"
                        >
                          {copiedKey === ep.key ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <ClipboardCopy className="h-3.5 w-3.5" />
                          )}
                          <span>{copiedKey === ep.key ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                      <code className="block truncate rounded-lg bg-[#18181b] px-2.5 py-2 text-[11px] text-amber-300 font-mono-nums">
                        {ep.value}
                      </code>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-zinc-800 bg-[#242429] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-zinc-300">
                        MCP Client Config (mcp.json)
                      </span>
                      <button
                        type="button"
                        onClick={() => void copyText('cfg', mcpConfigJson)}
                        className="flex min-h-[34px] items-center gap-1 rounded-lg bg-zinc-800 px-2.5 text-[11px] font-medium text-zinc-200 hover:bg-zinc-700"
                      >
                        {copiedKey === 'cfg' ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <ClipboardCopy className="h-3.5 w-3.5" />
                        )}
                        <span>{copiedKey === 'cfg' ? 'Copied' : 'Copy JSON'}</span>
                      </button>
                    </div>
                    <pre className="max-h-20 overflow-auto rounded-lg bg-[#18181b] px-2.5 py-1.5 text-[10px] text-zinc-300 font-mono-nums">
                      {mcpConfigJson}
                    </pre>
                  </div>

                  <div className="rounded-xl border border-zinc-800 bg-[#242429] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-zinc-300">
                        Universal REST Action (POST /api/connector/tool)
                      </span>
                      <button
                        type="button"
                        onClick={() => void copyText('curl', restCurlSnippet)}
                        className="flex min-h-[34px] items-center gap-1 rounded-lg bg-zinc-800 px-2.5 text-[11px] font-medium text-zinc-200 hover:bg-zinc-700"
                      >
                        {copiedKey === 'curl' ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <ClipboardCopy className="h-3.5 w-3.5" />
                        )}
                        <span>{copiedKey === 'curl' ? 'Copied' : 'Copy cURL'}</span>
                      </button>
                    </div>
                    <pre className="max-h-20 overflow-auto rounded-lg bg-[#18181b] px-2.5 py-1.5 text-[10px] text-sky-300 font-mono-nums">
                      {restCurlSnippet}
                    </pre>
                  </div>
                </div>

                {mcpStatus && mcpStatus.tools.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-zinc-400">
                      Exposed Connector Tools ({mcpStatus.tools.length})
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {mcpStatus.tools.map((t) => (
                        <div
                          key={t.name}
                          className="rounded-lg border border-zinc-800 bg-[#222227] px-2.5 py-1.5"
                        >
                          <div className="text-[11px] font-semibold text-amber-300 font-mono-nums">
                            {t.name}
                          </div>
                          <div className="truncate text-[11px] text-zinc-400">{t.description}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {mcpStatus && mcpStatus.recentActivity.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-zinc-400">
                      Recent Agent Commands
                    </span>
                    <div className="space-y-1">
                      {mcpStatus.recentActivity.slice(0, 6).map((act) => (
                        <div
                          key={act.id}
                          className="flex items-center justify-between rounded-lg border border-zinc-800 bg-[#1e1e22] px-2.5 py-1.5 text-[11px]"
                        >
                          <span className="font-mono-nums text-sky-300">{act.tool}</span>
                          <span className="truncate pl-2 text-zinc-300">{act.summary}</span>
                        </div>
                      ))}
                    </div>
                  </div>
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

      {/* Optional On-Demand Beginner Easy Start Guide (only when toggled open while collapsed) */}
      {!isExpanded && guideOpen && (
        <div className="pointer-events-auto mb-1.5 w-[calc(100%-1rem)] sm:max-w-[680px] rounded-2xl border border-zinc-800 bg-[#1b1b1f] p-3.5 shadow-2xl">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#e87d0d]" />
              <span className="text-xs font-semibold text-zinc-100">
                Easy 4-Step Quick Start
              </span>
            </div>
            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              aria-label="Close guide"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onApplyTemplate('cow_chase');
                setGuideOpen(false);
              }}
              className="flex min-h-[48px] flex-col items-start justify-center rounded-xl border border-[#e87d0d]/50 bg-[#e87d0d]/10 px-3 py-2 text-left hover:bg-[#e87d0d]/20"
            >
              <span className="text-xs font-semibold text-[#fbbf24]">
                1. Load Cow Police Chase
              </span>
              <span className="text-[11px] text-zinc-300">
                Start the animated desert highway chase
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onUpdateTimeline({ playing: false });
                onChangeInteractionMode('object');
                onChangeTransformMode('translate');
                onSelectTab('transform');
                setGuideOpen(false);
              }}
              className="flex min-h-[48px] flex-col items-start justify-center rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2 text-left hover:border-zinc-600"
            >
              <span className="text-xs font-semibold text-zinc-100">
                2. Pause &amp; Move Selected
              </span>
              <span className="text-[11px] text-zinc-400">
                Drag colored arrows in 3D or tap Add 3D
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onApplyAnimationPreset('bounce_drop');
                onSelectTab('timeline');
                setGuideOpen(false);
              }}
              className="flex min-h-[48px] flex-col items-start justify-center rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2 text-left hover:border-zinc-600"
            >
              <span className="text-xs font-semibold text-zinc-100">
                3. Bounce Selected in 1 Tap
              </span>
              <span className="text-[11px] text-zinc-400">
                Animate anything with motion presets
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onCapturePhoto();
                onSelectTab('captures');
                setGuideOpen(false);
              }}
              className="flex min-h-[48px] flex-col items-start justify-center rounded-xl border border-zinc-800 bg-[#242429] px-3 py-2 text-left hover:border-zinc-600"
            >
              <span className="text-xs font-semibold text-zinc-100">
                4. Snap Photo or Video
              </span>
              <span className="text-[11px] text-zinc-400">
                Save PNG photos &amp; WebM/MP4 clips
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Slim Beginner Quick-Action Bar (44px, shown only when dock sheet is collapsed) */}
      {!isExpanded && (
        <div className="pointer-events-auto flex h-11 w-full sm:max-w-[960px] items-center justify-between gap-1.5 border-t border-zinc-800/80 bg-[#18181b]/95 px-2.5 sm:rounded-t-2xl sm:border-x">
          <button
            type="button"
            onClick={() => onUpdateTimeline({ playing: !timeline.playing })}
            className={`flex min-h-[34px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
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
            <span>{timeline.playing ? 'Pause Chase' : 'Play Chase'}</span>
          </button>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setGuideOpen((v) => !v)}
              className={`flex min-h-[34px] items-center gap-1 rounded-xl border px-2.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                guideOpen
                  ? 'border-[#e87d0d] bg-[#e87d0d]/15 text-[#fbbf24]'
                  : 'border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 text-[#e87d0d]" />
              <span>Easy Guide</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setGuideOpen(false);
                onSelectTab('scene');
              }}
              className="flex min-h-[34px] items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-800 px-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5 text-emerald-400" />
              <span>Add 3D</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setGuideOpen(false);
                onSelectTab('timeline');
              }}
              className="flex min-h-[34px] items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-800 px-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700 whitespace-nowrap shrink-0"
            >
              <Film className="h-3.5 w-3.5 text-amber-400" />
              <span>Animate</span>
            </button>
          </div>
        </div>
      )}

      {/* Fixed Thumb-Zone Bottom Navigation Bar (56px height) */}
      <nav
        aria-label="Studio tools"
        className={`pointer-events-auto flex h-14 w-full sm:max-w-[960px] sm:grid sm:grid-cols-10 items-center overflow-x-auto border-t border-zinc-800 bg-[#18181b] sm:border-x ${
          isExpanded ? 'sm:rounded-t-2xl' : ''
        }`}
      >
        {DOCK_TABS.map((tab) => {
          const active = activeTab === tab.id;
          const label =
            tab.id === 'captures' && captures.length > 0
              ? `Photos (${captures.length})`
              : tab.label;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setGuideOpen(false);
                onSelectTab(active ? null : tab.id);
              }}
              className={`flex h-full min-h-[44px] min-w-[56px] shrink-0 sm:min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                active ? 'text-[#e87d0d]' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab.icon}
              <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">
                {label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
