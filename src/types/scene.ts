export type MeshPrimitiveType =
  | 'suzanne'
  | 'cow'
  | 'police_car'
  | 'highway'
  | 'cube'
  | 'uv_sphere'
  | 'ico_sphere'
  | 'cylinder'
  | 'cone'
  | 'torus'
  | 'torus_knot'
  | 'capsule'
  | 'gem'
  | 'plane'
  | 'turntable'
  | 'point_light'
  | 'spot_light'
  | 'imported';

export type ShadingMode = 'wireframe' | 'solid' | 'matcap' | 'material' | 'rendered';

export type InteractionMode = 'object' | 'edit' | 'sculpt';

export interface ProportionalEditSettings {
  enabled: boolean;
  radius: number;
}

export type SculptBrush = 'draw' | 'inflate' | 'pinch' | 'flatten' | 'crease' | 'smooth';

export type TransformMode = 'select' | 'translate' | 'rotate' | 'scale';

export type TransformSpace = 'world' | 'local';

export type CameraPreset = 'perspective' | 'front' | 'right' | 'top';

export type LightingPreset = 'studio' | 'golden' | 'noir' | 'clay';

export type ProceduralTextureType =
  | 'none'
  | 'checker'
  | 'brushed'
  | 'carbon'
  | 'stone'
  | 'wood';

export type DockTab =
  | 'scene'
  | 'transform'
  | 'edit'
  | 'sculpt'
  | 'material'
  | 'modifiers'
  | 'timeline'
  | 'captures'
  | 'mcp'
  | 'world';

export interface SculptSettings {
  brush: SculptBrush;
  radius: number; // 0.15 .. 1.2
  strength: number; // 0.05 .. 0.6
  invert: boolean;
  symmetryX: boolean;
}

export interface MaterialConfig {
  color: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
  transmission: number; // 0..0.95 optical glass
  ior: number; // 1.1..2.3
  emissive: string;
  emissiveIntensity: number;
  flatShading: boolean;
  wireframeOverlay: boolean;
  textureType: ProceduralTextureType;
  textureRepeat: number; // 1..8
  bumpScale: number; // 0..0.15
  lightIntensity?: number; // For point_light / spot_light objects
  lightDistance?: number;
}

export interface ModifierConfig {
  subdivision: number; // 0 | 1 | 2
  bevel: number; // 0..0.2
  arrayCount: number; // 1..5
  arrayOffset: number; // 1.2..4.0
  arrayRadial?: boolean;
  mirrorX: boolean;
  twist: number; // -2..2 radians
  taper: number; // -0.8..0.8
  bend: number; // -1.5..1.5
}

export interface KeyframeData {
  frame: number;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
}

export interface SceneObjectData {
  id: string;
  name: string;
  primitive: MeshPrimitiveType;
  visible: boolean;
  position: [number, number, number];
  rotation: [number, number, number]; // Degrees [rx, ry, rz]
  scale: [number, number, number];
  material: MaterialConfig;
  modifiers: ModifierConfig;
  keyframes?: KeyframeData[];
  /** Per-child-mesh sculpted or edited vertex position overrides */
  sculptPositions?: Record<number, number[]>;
  /** Reference key for user-imported GLB/OBJ/STL models */
  importedAssetKey?: string;
}

export type AnimationEasing = 'smooth' | 'linear' | 'bounce';

export type AnimationPresetId =
  | 'turntable_360'
  | 'hover_bob'
  | 'bounce_drop'
  | 'pulse_scale'
  | 'swing_pendulum'
  | 'orbit_loop';

export interface AnimationClipTrack {
  objectName: string;
  keyframes: KeyframeData[];
}

export interface AnimationClipDocument {
  version: number;
  type: 'blender-web-animation';
  name: string;
  fps: number;
  totalFrames: number;
  easing: AnimationEasing;
  tracks: AnimationClipTrack[];
}

export interface TimelineState {
  playing: boolean;
  currentFrame: number;
  totalFrames: number;
  fps: number;
  loop: boolean;
  easing: AnimationEasing;
  autoKey?: boolean;
}

export interface WorldSettings {
  lightingPreset: LightingPreset;
  keyIntensity: number;
  rimIntensity: number;
  exposure: number;
  fov: number;
  showGrid: boolean;
  showAxes: boolean;
  bgTone: 'dark' | 'mid' | 'studio';
  turntableSpin: boolean;
  turntableRpm: number;
}

export interface SceneStats {
  objects: number;
  vertices: number;
  triangles: number;
  selectedDimensions?: [number, number, number];
}

export interface CapturedMediaItem {
  id: string;
  kind: 'photo' | 'video';
  title: string;
  url: string;
  blob: Blob;
  mimeType: string;
  sizeBytes: number;
  createdAt: number;
  durationSec?: number;
}

export interface AgentActivityItem {
  id: string;
  tool: string;
  summary: string;
  timestamp: number;
}

export interface McpStatusInfo {
  connected: boolean;
  activeSessions: number;
  connectedViewports: number;
  revision: number;
  authRequired: boolean;
  endpointPath: string;
  ssePath?: string;
  openApiPath?: string;
  restToolPath?: string;
  tools: Array<{ name: string; description: string }>;
  recentActivity: AgentActivityItem[];
}
