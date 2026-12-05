import { randomUUID } from 'node:crypto';
import type { Response } from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

export type PrimitiveType =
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
  | 'spot_light';

export type ShadingMode = 'wireframe' | 'solid' | 'matcap' | 'material' | 'rendered';
export type AnimationEasing = 'smooth' | 'linear' | 'bounce';
export type AnimationPresetId =
  | 'turntable_360'
  | 'hover_bob'
  | 'bounce_drop'
  | 'pulse_scale'
  | 'swing_pendulum'
  | 'orbit_loop';

export interface ServerKeyframe {
  frame: number;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
}

export interface ServerMaterialConfig {
  color: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
  transmission: number;
  ior: number;
  emissive: string;
  emissiveIntensity: number;
  flatShading: boolean;
  wireframeOverlay: boolean;
  textureType: string;
  textureRepeat: number;
  bumpScale: number;
  lightIntensity?: number;
  lightDistance?: number;
}

export interface ServerModifierConfig {
  subdivision: number;
  bevel: number;
  arrayCount: number;
  arrayOffset: number;
  arrayRadial?: boolean;
  mirrorX: boolean;
  twist: number;
  taper: number;
  bend: number;
}

export interface ServerSceneObject {
  id: string;
  name: string;
  primitive: string;
  visible: boolean;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  material: ServerMaterialConfig;
  modifiers: ServerModifierConfig;
  keyframes?: ServerKeyframe[];
  sculptPositions?: Record<number, number[]>;
  importedAssetKey?: string;
}

export interface ServerTimelineState {
  playing: boolean;
  currentFrame: number;
  totalFrames: number;
  fps: number;
  loop: boolean;
  easing: AnimationEasing;
  autoKey?: boolean;
}

export interface ServerWorldSettings {
  lightingPreset: 'studio' | 'golden' | 'noir' | 'clay';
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

export interface AgentActivityEntry {
  id: string;
  tool: string;
  summary: string;
  timestamp: number;
}

export interface StudioStateSnapshot {
  objects: ServerSceneObject[];
  selectedId: string | null;
  timeline: ServerTimelineState;
  world: ServerWorldSettings;
  shadingMode: ShadingMode;
  revision: number;
}

const DEFAULT_MODIFIERS: ServerModifierConfig = {
  subdivision: 1,
  bevel: 0.08,
  arrayCount: 1,
  arrayOffset: 2.2,
  arrayRadial: false,
  mirrorX: false,
  twist: 0,
  taper: 0,
  bend: 0,
};

function makeDefaultMaterial(overrides: Partial<ServerMaterialConfig> = {}): ServerMaterialConfig {
  return {
    color: '#a1a1aa',
    metalness: 0.35,
    roughness: 0.38,
    clearcoat: 0.25,
    transmission: 0,
    ior: 1.5,
    emissive: '#000000',
    emissiveIntensity: 0,
    flatShading: false,
    wireframeOverlay: false,
    textureType: 'none',
    textureRepeat: 2,
    bumpScale: 0.02,
    ...overrides,
  };
}

function buildOvalChaseKeyframes(options: {
  phaseOffset: number;
  baseLane: number;
  weaveAmp: number;
  weaveCycles: number;
  hopAmp: number;
  hopCycles: number;
  bankDeg: number;
  scale: [number, number, number];
}): ServerKeyframe[] {
  const frames = [1, 11, 21, 31, 41, 51, 61, 71, 81, 91, 101, 111, 120];
  let prevYaw = 0;

  return frames.map((frame, idx) => {
    const t = frame === 120 ? 1 : (frame - 1) / 119;
    const theta = options.phaseOffset + t * Math.PI * 2;
    const lane =
      options.baseLane + Math.sin(t * options.weaveCycles * Math.PI * 2) * options.weaveAmp;
    const rx = 5.4 + lane;
    const rz = 3.2 + lane * 0.72;

    const x = Number((Math.cos(theta) * rx).toFixed(2));
    const z = Number((Math.sin(theta) * rz).toFixed(2));
    const y = Number(
      (0.08 + Math.abs(Math.sin(t * options.hopCycles * Math.PI * 2)) * options.hopAmp).toFixed(2)
    );

    const dx = -Math.sin(theta) * rx;
    const dz = Math.cos(theta) * rz;
    let yaw = (Math.atan2(dx, dz) * 180) / Math.PI;
    if (idx === 0) {
      prevYaw = yaw;
    } else {
      while (yaw > prevYaw + 180) yaw -= 360;
      while (yaw < prevYaw - 180) yaw += 360;
      prevYaw = yaw;
    }

    const roll = Number(
      (Math.sin(t * Math.PI * 2 + options.phaseOffset) * options.bankDeg).toFixed(1)
    );
    return {
      frame,
      position: [x, y, z],
      rotation: [0, Number(yaw.toFixed(1)), roll],
      scale: [...options.scale],
    };
  });
}

function createInitialObjects(): ServerSceneObject[] {
  return [
    {
      id: 'obj-highway',
      name: 'Highway Loop',
      primitive: 'highway',
      visible: true,
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      material: makeDefaultMaterial({ color: '#27272a', metalness: 0.1, roughness: 0.85, clearcoat: 0.05 }),
      modifiers: { ...DEFAULT_MODIFIERS, subdivision: 1 },
    },
    {
      id: 'obj-cow',
      name: 'Runaway Cow',
      primitive: 'cow',
      visible: true,
      position: [5.4, 0.08, 0],
      rotation: [0, 0, 0],
      scale: [1.15, 1.15, 1.15],
      material: makeDefaultMaterial({ color: '#f8fafc', metalness: 0.04, roughness: 0.62, clearcoat: 0.1 }),
      modifiers: { ...DEFAULT_MODIFIERS, subdivision: 1 },
      keyframes: buildOvalChaseKeyframes({
        phaseOffset: 0,
        baseLane: 0,
        weaveAmp: 0.55,
        weaveCycles: 4,
        hopAmp: 0.26,
        hopCycles: 6,
        bankDeg: 8,
        scale: [1.15, 1.15, 1.15],
      }),
    },
    {
      id: 'obj-police-1',
      name: 'Police Cruiser 1',
      primitive: 'police_car',
      visible: true,
      position: [4.1, 0.08, -1.9],
      rotation: [0, -35, 0],
      scale: [0.95, 0.95, 0.95],
      material: makeDefaultMaterial({ color: '#18181b', metalness: 0.6, roughness: 0.2, clearcoat: 0.92 }),
      modifiers: { ...DEFAULT_MODIFIERS, subdivision: 1 },
      keyframes: buildOvalChaseKeyframes({
        phaseOffset: -0.62,
        baseLane: -0.35,
        weaveAmp: 0.35,
        weaveCycles: 3,
        hopAmp: 0.03,
        hopCycles: 4,
        bankDeg: 7,
        scale: [0.95, 0.95, 0.95],
      }),
    },
    {
      id: 'obj-police-2',
      name: 'Police Cruiser 2',
      primitive: 'police_car',
      visible: true,
      position: [2.2, 0.08, -3.4],
      rotation: [0, -68, 0],
      scale: [0.95, 0.95, 0.95],
      material: makeDefaultMaterial({ color: '#18181b', metalness: 0.6, roughness: 0.2, clearcoat: 0.92 }),
      modifiers: { ...DEFAULT_MODIFIERS, subdivision: 1 },
      keyframes: buildOvalChaseKeyframes({
        phaseOffset: -1.16,
        baseLane: 0.55,
        weaveAmp: 0.25,
        weaveCycles: 2,
        hopAmp: 0.02,
        hopCycles: 4,
        bankDeg: 6,
        scale: [0.95, 0.95, 0.95],
      }),
    },
    {
      id: 'obj-chase-light',
      name: 'Chopper Spotlight',
      primitive: 'spot_light',
      visible: true,
      position: [3.2, 5.8, 0.4],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      material: makeDefaultMaterial({
        color: '#fef08a',
        emissive: '#fef08a',
        emissiveIntensity: 1,
        lightIntensity: 28,
        lightDistance: 24,
      }),
      modifiers: { ...DEFAULT_MODIFIERS },
    },
  ];
}

export const PRIMITIVE_VALUES = [
  'cow',
  'police_car',
  'highway',
  'suzanne',
  'cube',
  'uv_sphere',
  'ico_sphere',
  'cylinder',
  'cone',
  'torus',
  'torus_knot',
  'capsule',
  'gem',
  'plane',
  'turntable',
  'point_light',
  'spot_light',
] as const;

export const PRESET_VALUES = [
  'turntable_360',
  'hover_bob',
  'bounce_drop',
  'pulse_scale',
  'swing_pendulum',
  'orbit_loop',
] as const;

export const SHADING_VALUES = ['wireframe', 'solid', 'matcap', 'material', 'rendered'] as const;
export const LIGHTING_VALUES = ['studio', 'golden', 'noir', 'clay'] as const;
export const EASING_VALUES = ['smooth', 'linear', 'bounce'] as const;
export const TEXTURE_VALUES = ['none', 'checker', 'brushed', 'carbon', 'stone', 'wood'] as const;

export const MCP_TOOL_CATALOG: Array<{ name: string; description: string }> = [
  { name: 'get_scene', description: 'Inspect all 3D objects, keyframes, timeline, and shading mode' },
  { name: 'add_object', description: 'Add a procedural mesh or studio light to the scene' },
  { name: 'transform_object', description: 'Move, rotate, scale, rename, or toggle visibility of an object' },
  { name: 'delete_object', description: 'Delete an object from the scene by ID or name' },
  { name: 'set_keyframes', description: 'Author custom keyframe poses on any object' },
  { name: 'apply_animation_preset', description: 'Apply 360 Spin, Hover Bob, Bounce, Pulse, Swing, or Orbit loops' },
  { name: 'clear_keyframes', description: 'Clear animation keyframes from one or all objects' },
  { name: 'control_timeline', description: 'Play, pause, scrub frame, adjust FPS, duration, or easing' },
  { name: 'update_material', description: 'Edit PBR color, metallic, roughness, glass transmission, glow, or texture' },
  { name: 'set_camera_and_shading', description: 'Switch camera presets, shading modes, or lighting rigs' },
  { name: 'import_animation_json', description: 'Import portable .bwa.json animation tracks onto scene objects' },
  { name: 'trigger_capture', description: 'Save a clean PNG photo or record an animation video in the viewport' },
];

export class StudioStateStore {
  state: StudioStateSnapshot;
  recentActivity: AgentActivityEntry[];
  sseClients: Set<Response>;
  activeMcpSessionCount: number;

  constructor() {
    this.state = {
      objects: createInitialObjects(),
      selectedId: 'obj-cow',
      timeline: {
        playing: true,
        currentFrame: 1,
        totalFrames: 120,
        fps: 24,
        loop: true,
        easing: 'linear',
        autoKey: false,
      },
      world: {
        lightingPreset: 'golden',
        keyIntensity: 2.8,
        rimIntensity: 1.4,
        exposure: 1.15,
        fov: 45,
        showGrid: false,
        showAxes: false,
        bgTone: 'dark',
        turntableSpin: false,
        turntableRpm: 6,
      },
      shadingMode: 'material',
      revision: 1,
    };
    this.recentActivity = [];
    this.sseClients = new Set<Response>();
    this.activeMcpSessionCount = 0;
  }

  addSseClient(res: Response): void {
    this.sseClients.add(res);
  }

  removeSseClient(res: Response): void {
    this.sseClients.delete(res);
  }

  broadcastEvent(eventName: string, payload: unknown): void {
    const data = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of this.sseClients) {
      try {
        client.write(data);
      } catch {
        this.sseClients.delete(client);
      }
    }
  }

  recordAgentActivity(tool: string, summary: string): void {
    const entry: AgentActivityEntry = {
      id: randomUUID().slice(0, 8),
      tool,
      summary: summary.slice(0, 160),
      timestamp: Date.now(),
    };
    this.recentActivity = [entry, ...this.recentActivity].slice(0, 25);
    this.broadcastEvent('agent_activity', entry);
  }

  commitAgentMutation(tool: string, summary: string): void {
    this.state.revision += 1;
    this.recordAgentActivity(tool, summary);
    this.broadcastEvent('state_sync', {
      sourceClientId: 'mcp-agent',
      state: this.state,
    });
  }

  applyClientSync(payload: Partial<StudioStateSnapshot>, sourceClientId: string): StudioStateSnapshot {
    if (Array.isArray(payload.objects) && payload.objects.length <= 80) {
      this.state.objects = payload.objects.slice(0, 80);
    }
    if (payload.selectedId !== undefined) {
      this.state.selectedId = payload.selectedId;
    }
    if (payload.timeline) {
      this.state.timeline = { ...this.state.timeline, ...payload.timeline };
    }
    if (payload.world) {
      this.state.world = { ...this.state.world, ...payload.world };
    }
    if (payload.shadingMode && (SHADING_VALUES as readonly string[]).includes(payload.shadingMode)) {
      this.state.shadingMode = payload.shadingMode;
    }
    this.state.revision += 1;
    this.broadcastEvent('state_sync', {
      sourceClientId,
      state: this.state,
    });
    return this.state;
  }

  findObject(objectId?: string, name?: string): ServerSceneObject | undefined {
    if (objectId) {
      const byId = this.state.objects.find((o) => o.id === objectId);
      if (byId) return byId;
    }
    if (name) {
      const lower = name.trim().toLowerCase();
      const exact = this.state.objects.find((o) => o.name.toLowerCase() === lower);
      if (exact) return exact;
      return this.state.objects.find((o) => o.name.toLowerCase().includes(lower));
    }
    if (this.state.selectedId) {
      return this.state.objects.find((o) => o.id === this.state.selectedId);
    }
    return this.state.objects[0];
  }
}

export const studioStore = new StudioStateStore();

function buildPresetKeyframes(
  preset: AnimationPresetId,
  base: ServerSceneObject,
  totalFrames: number
): { keyframes: ServerKeyframe[]; easing: AnimationEasing } {
  const end = Math.max(12, Math.round(totalFrames));
  const q1 = Math.max(2, Math.round(end * 0.25));
  const mid = Math.max(3, Math.round(end * 0.5));
  const q3 = Math.max(4, Math.round(end * 0.75));
  const [px, py, pz] = base.position;
  const [rx, ry, rz] = base.rotation;
  const [sx, sy, sz] = base.scale;

  switch (preset) {
    case 'turntable_360':
      return {
        easing: 'linear',
        keyframes: [
          { frame: 1, position: [px, py, pz], rotation: [rx, ry, rz], scale: [sx, sy, sz] },
          { frame: mid, position: [px, py, pz], rotation: [rx, ry + 180, rz], scale: [sx, sy, sz] },
          { frame: end, position: [px, py, pz], rotation: [rx, ry + 360, rz], scale: [sx, sy, sz] },
        ],
      };
    case 'hover_bob':
      return {
        easing: 'smooth',
        keyframes: [
          { frame: 1, position: [px, py, pz], rotation: [rx, ry, rz], scale: [sx, sy, sz] },
          {
            frame: mid,
            position: [px, Number((py + 0.55).toFixed(3)), pz],
            rotation: [rx + 6, ry + 18, rz],
            scale: [sx, sy, sz],
          },
          { frame: end, position: [px, py, pz], rotation: [rx, ry, rz], scale: [sx, sy, sz] },
        ],
      };
    case 'bounce_drop':
      return {
        easing: 'bounce',
        keyframes: [
          {
            frame: 1,
            position: [px, Number((py + 1.8).toFixed(3)), pz],
            rotation: [rx, ry, rz],
            scale: [sx, sy, sz],
          },
          {
            frame: mid,
            position: [px, py, pz],
            rotation: [rx, ry + 15, rz],
            scale: [Number((sx * 1.12).toFixed(3)), Number((sy * 0.86).toFixed(3)), Number((sz * 1.12).toFixed(3))],
          },
          {
            frame: end,
            position: [px, Number((py + 1.8).toFixed(3)), pz],
            rotation: [rx, ry, rz],
            scale: [sx, sy, sz],
          },
        ],
      };
    case 'pulse_scale':
      return {
        easing: 'smooth',
        keyframes: [
          { frame: 1, position: [px, py, pz], rotation: [rx, ry, rz], scale: [sx, sy, sz] },
          {
            frame: mid,
            position: [px, py, pz],
            rotation: [rx, ry + 45, rz],
            scale: [Number((sx * 1.32).toFixed(3)), Number((sy * 1.32).toFixed(3)), Number((sz * 1.32).toFixed(3))],
          },
          { frame: end, position: [px, py, pz], rotation: [rx, ry, rz], scale: [sx, sy, sz] },
        ],
      };
    case 'swing_pendulum':
      return {
        easing: 'smooth',
        keyframes: [
          { frame: 1, position: [px, py, pz], rotation: [rx, ry, rz - 28], scale: [sx, sy, sz] },
          { frame: mid, position: [px, py, pz], rotation: [rx, ry, rz + 28], scale: [sx, sy, sz] },
          { frame: end, position: [px, py, pz], rotation: [rx, ry, rz - 28], scale: [sx, sy, sz] },
        ],
      };
    case 'orbit_loop': {
      const r = Math.max(1.6, Math.hypot(px, pz));
      return {
        easing: 'linear',
        keyframes: [
          { frame: 1, position: [r, py, 0], rotation: [rx, 0, rz], scale: [sx, sy, sz] },
          { frame: q1, position: [0, py + 0.25, r], rotation: [rx, -90, rz], scale: [sx, sy, sz] },
          { frame: mid, position: [-r, py, 0], rotation: [rx, -180, rz], scale: [sx, sy, sz] },
          { frame: q3, position: [0, py + 0.25, -r], rotation: [rx, -270, rz], scale: [sx, sy, sz] },
          { frame: end, position: [r, py, 0], rotation: [rx, -360, rz], scale: [sx, sy, sz] },
        ],
      };
    }
  }
}

const vec3Schema = z.tuple([
  z.number().finite().min(-100).max(100),
  z.number().finite().min(-100).max(100),
  z.number().finite().min(-100).max(100),
]);

const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export function createStudioMcpServer(store: StudioStateStore = studioStore): McpServer {
  const server = new McpServer({
    name: 'blender-web-studio-mcp',
    version: '1.0.0',
  });

  server.registerResource(
    'scene-state',
    'studio://scene',
    {
      title: 'Live 3D Scene State',
      description: 'JSON snapshot of all 3D scene objects, keyframes, timeline, and world lighting',
      mimeType: 'application/json',
    },
    async () => ({
      contents: [
        {
          uri: 'studio://scene',
          mimeType: 'application/json',
          text: JSON.stringify(store.state, null, 2),
        },
      ],
    })
  );

  server.registerResource(
    'catalog',
    'studio://primitives',
    {
      title: 'Supported Primitives & Animation Presets',
      description: 'Available 3D primitives, shading modes, and animation presets',
      mimeType: 'application/json',
    },
    async () => ({
      contents: [
        {
          uri: 'studio://primitives',
          mimeType: 'application/json',
          text: JSON.stringify(
            {
              primitives: PRIMITIVE_VALUES,
              animationPresets: PRESET_VALUES,
              shadingModes: SHADING_VALUES,
              easingModes: EASING_VALUES,
            },
            null,
            2
          ),
        },
      ],
    })
  );

  server.registerTool(
    'get_scene',
    {
      title: 'Get Scene State',
      description: 'Returns all objects in the 3D viewport, selected object ID, timeline state, and shading mode.',
      inputSchema: {},
    },
    async () => {
      store.recordAgentActivity('get_scene', `Read scene (${store.state.objects.length} objects)`);
      const summary = {
        selectedId: store.state.selectedId,
        shadingMode: store.state.shadingMode,
        timeline: store.state.timeline,
        world: store.state.world,
        objects: store.state.objects.map((o) => ({
          id: o.id,
          name: o.name,
          primitive: o.primitive,
          visible: o.visible,
          position: o.position,
          rotation: o.rotation,
          scale: o.scale,
          color: o.material.color,
          keyframeCount: o.keyframes?.length ?? 0,
          keyframes: o.keyframes ?? [],
        })),
      };
      return {
        content: [{ type: 'text', text: JSON.stringify(summary, null, 2) }],
      };
    }
  );

  server.registerTool(
    'add_object',
    {
      title: 'Add 3D Object',
      description: 'Creates a new 3D mesh primitive or studio light in the scene and selects it.',
      inputSchema: {
        primitive: z.enum(PRIMITIVE_VALUES),
        name: z.string().min(1).max(64).optional(),
        position: vec3Schema.optional(),
        rotation: vec3Schema.optional(),
        scale: vec3Schema.optional(),
        color: hexColorSchema.optional(),
        metalness: z.number().min(0).max(1).optional(),
        roughness: z.number().min(0).max(1).optional(),
      },
    },
    async (args) => {
      if (store.state.objects.length >= 60) {
        return { isError: true, content: [{ type: 'text', text: 'Scene object limit (60) reached.' }] };
      }
      const isLight = args.primitive === 'point_light' || args.primitive === 'spot_light';
      const id = `obj-${Date.now()}-${randomUUID().slice(0, 4)}`;
      const obj: ServerSceneObject = {
        id,
        name: args.name ?? args.primitive,
        primitive: args.primitive,
        visible: true,
        position: args.position ?? (isLight ? [1.8, 3.2, 1.8] : [0, 0, 0]),
        rotation: args.rotation ?? [0, 0, 0],
        scale: args.scale ?? [1, 1, 1],
        material: makeDefaultMaterial({
          color: args.color ?? (isLight ? '#fde047' : '#e87d0d'),
          metalness: args.metalness ?? 0.35,
          roughness: args.roughness ?? 0.38,
          lightIntensity: isLight ? 18 : undefined,
          lightDistance: isLight ? 18 : undefined,
        }),
        modifiers: { ...DEFAULT_MODIFIERS },
      };
      store.state.objects.push(obj);
      store.state.selectedId = id;
      store.commitAgentMutation('add_object', `Added ${obj.name} (${obj.primitive})`);
      return {
        content: [{ type: 'text', text: JSON.stringify({ id: obj.id, name: obj.name, primitive: obj.primitive }) }],
      };
    }
  );

  server.registerTool(
    'transform_object',
    {
      title: 'Transform Object',
      description: 'Moves, rotates (degrees), scales, renames, or toggles visibility on an object.',
      inputSchema: {
        objectId: z.string().optional(),
        name: z.string().optional(),
        position: vec3Schema.optional(),
        rotation: vec3Schema.optional(),
        scale: vec3Schema.optional(),
        visible: z.boolean().optional(),
        newName: z.string().min(1).max(64).optional(),
      },
    },
    async (args) => {
      const target = store.findObject(args.objectId, args.name);
      if (!target) {
        return { isError: true, content: [{ type: 'text', text: 'Target object not found.' }] };
      }
      if (args.position) target.position = args.position;
      if (args.rotation) target.rotation = args.rotation;
      if (args.scale) target.scale = args.scale;
      if (typeof args.visible === 'boolean') target.visible = args.visible;
      if (args.newName) target.name = args.newName;
      store.state.selectedId = target.id;
      store.commitAgentMutation('transform_object', `Transformed ${target.name}`);
      return {
        content: [{ type: 'text', text: JSON.stringify({ id: target.id, position: target.position, rotation: target.rotation, scale: target.scale }) }],
      };
    }
  );

  server.registerTool(
    'delete_object',
    {
      title: 'Delete Object',
      description: 'Deletes an object from the scene by objectId or name.',
      inputSchema: {
        objectId: z.string().optional(),
        name: z.string().optional(),
      },
    },
    async (args) => {
      const target = store.findObject(args.objectId, args.name);
      if (!target) {
        return { isError: true, content: [{ type: 'text', text: 'Object not found.' }] };
      }
      store.state.objects = store.state.objects.filter((o) => o.id !== target.id);
      if (store.state.selectedId === target.id) {
        store.state.selectedId = store.state.objects[0]?.id ?? null;
      }
      store.commitAgentMutation('delete_object', `Deleted ${target.name}`);
      return {
        content: [{ type: 'text', text: `Deleted ${target.name} (${target.id}).` }],
      };
    }
  );

  server.registerTool(
    'set_keyframes',
    {
      title: 'Set Object Keyframes',
      description: 'Creates or updates animation keyframes on an object and optionally starts playback.',
      inputSchema: {
        objectId: z.string().optional(),
        name: z.string().optional(),
        keyframes: z
          .array(
            z.object({
              frame: z.number().min(1).max(2400),
              position: vec3Schema.optional(),
              rotation: vec3Schema.optional(),
              scale: vec3Schema.optional(),
            })
          )
          .min(1)
          .max(120),
        replaceAll: z.boolean().optional(),
        easing: z.enum(EASING_VALUES).optional(),
        play: z.boolean().optional(),
      },
    },
    async (args) => {
      const target = store.findObject(args.objectId, args.name);
      if (!target) {
        return { isError: true, content: [{ type: 'text', text: 'Target object not found.' }] };
      }
      const normalized: ServerKeyframe[] = args.keyframes.map((k) => ({
        frame: Math.round(k.frame),
        position: k.position ?? [...target.position],
        rotation: k.rotation ?? [...target.rotation],
        scale: k.scale ?? [...target.scale],
      }));
      if (args.replaceAll) {
        target.keyframes = normalized.sort((a, b) => a.frame - b.frame);
      } else {
        const merged = new Map<number, ServerKeyframe>();
        (target.keyframes ?? []).forEach((k) => merged.set(Math.round(k.frame), k));
        normalized.forEach((k) => merged.set(k.frame, k));
        target.keyframes = Array.from(merged.values()).sort((a, b) => a.frame - b.frame);
      }
      const maxFrame = Math.max(store.state.timeline.totalFrames, ...target.keyframes.map((k) => k.frame));
      store.state.timeline.totalFrames = Math.min(2400, maxFrame);
      if (args.easing) store.state.timeline.easing = args.easing;
      if (typeof args.play === 'boolean') store.state.timeline.playing = args.play;
      store.state.selectedId = target.id;
      store.commitAgentMutation(
        'set_keyframes',
        `Set ${normalized.length} keyframes on ${target.name}${args.play ? ' & playing' : ''}`
      );
      return {
        content: [{ type: 'text', text: JSON.stringify({ objectId: target.id, keyframeCount: target.keyframes.length, playing: store.state.timeline.playing }) }],
      };
    }
  );

  server.registerTool(
    'apply_animation_preset',
    {
      title: 'Apply Animation Preset',
      description: 'Generates looping keyframes on an object from a motion preset (turntable_360, hover_bob, bounce_drop, pulse_scale, swing_pendulum, orbit_loop).',
      inputSchema: {
        preset: z.enum(PRESET_VALUES),
        objectId: z.string().optional(),
        name: z.string().optional(),
        totalFrames: z.number().min(12).max(600).optional(),
        play: z.boolean().optional(),
      },
    },
    async (args) => {
      const target = store.findObject(args.objectId, args.name);
      if (!target) {
        return { isError: true, content: [{ type: 'text', text: 'Target object not found.' }] };
      }
      const frames = Math.round(args.totalFrames ?? store.state.timeline.totalFrames);
      const { keyframes, easing } = buildPresetKeyframes(args.preset, target, frames);
      target.keyframes = keyframes;
      store.state.timeline.totalFrames = frames;
      store.state.timeline.easing = easing;
      store.state.timeline.currentFrame = 1;
      store.state.timeline.playing = args.play ?? true;
      store.state.selectedId = target.id;
      store.commitAgentMutation(
        'apply_animation_preset',
        `Applied ${args.preset} to ${target.name}`
      );
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              objectId: target.id,
              name: target.name,
              preset: args.preset,
              keyframeCount: keyframes.length,
              playing: store.state.timeline.playing,
            }),
          },
        ],
      };
    }
  );

  server.registerTool(
    'clear_keyframes',
    {
      title: 'Clear Keyframes',
      description: 'Removes animation keyframes from a specific object, or all objects if clearAll=true.',
      inputSchema: {
        objectId: z.string().optional(),
        name: z.string().optional(),
        clearAll: z.boolean().optional(),
      },
    },
    async (args) => {
      if (args.clearAll) {
        store.state.objects.forEach((o) => {
          o.keyframes = undefined;
        });
        store.state.timeline.playing = false;
        store.commitAgentMutation('clear_keyframes', 'Cleared all scene animations');
        return { content: [{ type: 'text', text: 'Cleared keyframes on all scene objects.' }] };
      }
      const target = store.findObject(args.objectId, args.name);
      if (!target) {
        return { isError: true, content: [{ type: 'text', text: 'Object not found.' }] };
      }
      target.keyframes = undefined;
      store.commitAgentMutation('clear_keyframes', `Cleared keyframes on ${target.name}`);
      return { content: [{ type: 'text', text: `Cleared keyframes on ${target.name}.` }] };
    }
  );

  server.registerTool(
    'control_timeline',
    {
      title: 'Control Animation Timeline',
      description: 'Controls play/pause, current frame, FPS, total frames, loop, and easing.',
      inputSchema: {
        playing: z.boolean().optional(),
        currentFrame: z.number().min(1).max(2400).optional(),
        totalFrames: z.number().min(12).max(2400).optional(),
        fps: z.number().min(6).max(60).optional(),
        loop: z.boolean().optional(),
        easing: z.enum(EASING_VALUES).optional(),
      },
    },
    async (args) => {
      if (typeof args.playing === 'boolean') store.state.timeline.playing = args.playing;
      if (typeof args.totalFrames === 'number') store.state.timeline.totalFrames = Math.round(args.totalFrames);
      if (typeof args.currentFrame === 'number') {
        store.state.timeline.currentFrame = Math.min(
          store.state.timeline.totalFrames,
          Math.max(1, Math.round(args.currentFrame))
        );
      }
      if (typeof args.fps === 'number') store.state.timeline.fps = Math.round(args.fps);
      if (typeof args.loop === 'boolean') store.state.timeline.loop = args.loop;
      if (args.easing) store.state.timeline.easing = args.easing;
      store.commitAgentMutation(
        'control_timeline',
        `Timeline ${store.state.timeline.playing ? 'playing' : 'paused'} @ F${store.state.timeline.currentFrame}`
      );
      return { content: [{ type: 'text', text: JSON.stringify(store.state.timeline) }] };
    }
  );

  server.registerTool(
    'update_material',
    {
      title: 'Update PBR Material',
      description: 'Changes color, metallic, roughness, clearcoat, glass transmission, glow, or procedural texture.',
      inputSchema: {
        objectId: z.string().optional(),
        name: z.string().optional(),
        color: hexColorSchema.optional(),
        metalness: z.number().min(0).max(1).optional(),
        roughness: z.number().min(0).max(1).optional(),
        clearcoat: z.number().min(0).max(1).optional(),
        transmission: z.number().min(0).max(0.95).optional(),
        emissive: hexColorSchema.optional(),
        emissiveIntensity: z.number().min(0).max(5).optional(),
        textureType: z.enum(TEXTURE_VALUES).optional(),
      },
    },
    async (args) => {
      const target = store.findObject(args.objectId, args.name);
      if (!target) {
        return { isError: true, content: [{ type: 'text', text: 'Object not found.' }] };
      }
      if (args.color) target.material.color = args.color;
      if (typeof args.metalness === 'number') target.material.metalness = args.metalness;
      if (typeof args.roughness === 'number') target.material.roughness = args.roughness;
      if (typeof args.clearcoat === 'number') target.material.clearcoat = args.clearcoat;
      if (typeof args.transmission === 'number') target.material.transmission = args.transmission;
      if (args.emissive) target.material.emissive = args.emissive;
      if (typeof args.emissiveIntensity === 'number') {
        target.material.emissiveIntensity = args.emissiveIntensity;
        if (args.emissiveIntensity > 0 && target.material.emissive === '#000000') {
          target.material.emissive = target.material.color;
        }
      }
      if (args.textureType) target.material.textureType = args.textureType;
      store.state.selectedId = target.id;
      store.commitAgentMutation('update_material', `Updated shader on ${target.name}`);
      return { content: [{ type: 'text', text: JSON.stringify(target.material) }] };
    }
  );

  server.registerTool(
    'set_camera_and_shading',
    {
      title: 'Set Camera & Shading',
      description: 'Switches camera angle preset, shading mode (wireframe/solid/matcap/material/rendered), or studio lighting rig.',
      inputSchema: {
        cameraPreset: z.enum(['perspective', 'front', 'right', 'top', 'frame']).optional(),
        shadingMode: z.enum(SHADING_VALUES).optional(),
        lightingPreset: z.enum(LIGHTING_VALUES).optional(),
      },
    },
    async (args) => {
      if (args.shadingMode) store.state.shadingMode = args.shadingMode;
      if (args.lightingPreset) store.state.world.lightingPreset = args.lightingPreset;
      store.commitAgentMutation(
        'set_camera_and_shading',
        `Viewport${args.shadingMode ? ` ${args.shadingMode}` : ''}${args.cameraPreset ? ` cam=${args.cameraPreset}` : ''}`
      );
      if (args.cameraPreset) {
        store.broadcastEvent('viewport_command', { type: 'camera', preset: args.cameraPreset });
      }
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              shadingMode: store.state.shadingMode,
              lightingPreset: store.state.world.lightingPreset,
              cameraPreset: args.cameraPreset ?? null,
            }),
          },
        ],
      };
    }
  );

  server.registerTool(
    'import_animation_json',
    {
      title: 'Import Animation Clip JSON',
      description: 'Imports a .bwa.json animation clip payload onto the target object or matching object names.',
      inputSchema: {
        clipJson: z.string().min(2).max(500_000),
        targetObjectId: z.string().optional(),
        play: z.boolean().optional(),
      },
    },
    async (args) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(args.clipJson);
      } catch {
        return { isError: true, content: [{ type: 'text', text: 'Invalid JSON in clipJson.' }] };
      }
      if (!parsed || typeof parsed !== 'object') {
        return { isError: true, content: [{ type: 'text', text: 'clipJson must be a JSON object.' }] };
      }
      const doc = parsed as {
        fps?: number;
        totalFrames?: number;
        easing?: AnimationEasing;
        tracks?: Array<{ objectName?: string; keyframes?: ServerKeyframe[] }>;
      };
      if (!Array.isArray(doc.tracks) || doc.tracks.length === 0) {
        return { isError: true, content: [{ type: 'text', text: 'clipJson must contain a non-empty tracks array.' }] };
      }
      let appliedCount = 0;
      const explicitTarget = args.targetObjectId ? store.findObject(args.targetObjectId) : undefined;
      for (const track of doc.tracks) {
        if (!Array.isArray(track.keyframes) || track.keyframes.length === 0) continue;
        const target =
          explicitTarget ??
          store.findObject(undefined, track.objectName) ??
          store.findObject(store.state.selectedId ?? undefined);
        if (target) {
          target.keyframes = track.keyframes.map((k) => ({
            frame: Math.max(1, Math.round(Number(k.frame) || 1)),
            position: k.position ?? [...target.position],
            rotation: k.rotation ?? [...target.rotation],
            scale: k.scale ?? [...target.scale],
          }));
          appliedCount += 1;
        }
      }
      if (typeof doc.fps === 'number') store.state.timeline.fps = Math.max(6, Math.min(60, Math.round(doc.fps)));
      if (typeof doc.totalFrames === 'number') {
        store.state.timeline.totalFrames = Math.max(12, Math.min(2400, Math.round(doc.totalFrames)));
      }
      if (doc.easing && (EASING_VALUES as readonly string[]).includes(doc.easing)) {
        store.state.timeline.easing = doc.easing;
      }
      if (typeof args.play === 'boolean') store.state.timeline.playing = args.play;
      store.commitAgentMutation('import_animation_json', `Imported ${appliedCount} animation track(s)`);
      return { content: [{ type: 'text', text: JSON.stringify({ appliedTracks: appliedCount }) }] };
    }
  );

  server.registerTool(
    'trigger_capture',
    {
      title: 'Capture Photo or Video',
      description: 'Instructs the connected 3D viewport to capture a clean PNG photo or record an animation video.',
      inputSchema: {
        kind: z.enum(['photo', 'video']),
      },
    },
    async (args) => {
      if (store.sseClients.size === 0) {
        return {
          isError: true,
          content: [{ type: 'text', text: 'No active browser viewport connected to capture from.' }],
        };
      }
      store.recordAgentActivity('trigger_capture', `Requested viewport ${args.kind} capture`);
      store.broadcastEvent('viewport_command', { type: 'capture', kind: args.kind });
      return {
        content: [
          {
            type: 'text',
            text: `Dispatched ${args.kind} capture command to ${store.sseClients.size} connected viewport(s).`,
          },
        ],
      };
    }
  );

  return server;
}

export function getSceneSummary(store: StudioStateStore = studioStore) {
  return {
    revision: store.state.revision,
    selectedId: store.state.selectedId,
    shadingMode: store.state.shadingMode,
    timeline: store.state.timeline,
    world: store.state.world,
    objects: store.state.objects.map((o) => ({
      id: o.id,
      name: o.name,
      primitive: o.primitive,
      visible: o.visible,
      position: o.position,
      rotation: o.rotation,
      scale: o.scale,
      color: o.material.color,
      material: o.material,
      keyframeCount: o.keyframes?.length ?? 0,
      keyframes: o.keyframes ?? [],
    })),
  };
}

export function getCatalogSummary() {
  return {
    primitives: PRIMITIVE_VALUES,
    animationPresets: PRESET_VALUES,
    shadingModes: SHADING_VALUES,
    lightingPresets: LIGHTING_VALUES,
    easingModes: EASING_VALUES,
    proceduralTextures: TEXTURE_VALUES,
    tools: MCP_TOOL_CATALOG,
  };
}

const addObjectBodySchema = z.object({
  primitive: z.enum(PRIMITIVE_VALUES),
  name: z.string().min(1).max(64).optional(),
  position: vec3Schema.optional(),
  rotation: vec3Schema.optional(),
  scale: vec3Schema.optional(),
  color: hexColorSchema.optional(),
  metalness: z.number().min(0).max(1).optional(),
  roughness: z.number().min(0).max(1).optional(),
});

const transformObjectBodySchema = z.object({
  objectId: z.string().optional(),
  name: z.string().optional(),
  position: vec3Schema.optional(),
  rotation: vec3Schema.optional(),
  scale: vec3Schema.optional(),
  visible: z.boolean().optional(),
  newName: z.string().min(1).max(64).optional(),
});

const deleteObjectBodySchema = z.object({
  objectId: z.string().optional(),
  name: z.string().optional(),
});

const setKeyframesBodySchema = z.object({
  objectId: z.string().optional(),
  name: z.string().optional(),
  keyframes: z
    .array(
      z.object({
        frame: z.number().min(1).max(2400),
        position: vec3Schema.optional(),
        rotation: vec3Schema.optional(),
        scale: vec3Schema.optional(),
      })
    )
    .min(1)
    .max(120),
  replaceAll: z.boolean().optional(),
  easing: z.enum(EASING_VALUES).optional(),
  play: z.boolean().optional(),
});

const applyPresetBodySchema = z.object({
  preset: z.enum(PRESET_VALUES),
  objectId: z.string().optional(),
  name: z.string().optional(),
  totalFrames: z.number().min(12).max(600).optional(),
  play: z.boolean().optional(),
});

const clearKeyframesBodySchema = z.object({
  objectId: z.string().optional(),
  name: z.string().optional(),
  clearAll: z.boolean().optional(),
});

const controlTimelineBodySchema = z.object({
  playing: z.boolean().optional(),
  currentFrame: z.number().min(1).max(2400).optional(),
  totalFrames: z.number().min(12).max(2400).optional(),
  fps: z.number().min(6).max(60).optional(),
  loop: z.boolean().optional(),
  easing: z.enum(EASING_VALUES).optional(),
});

const updateMaterialBodySchema = z.object({
  objectId: z.string().optional(),
  name: z.string().optional(),
  color: hexColorSchema.optional(),
  metalness: z.number().min(0).max(1).optional(),
  roughness: z.number().min(0).max(1).optional(),
  clearcoat: z.number().min(0).max(1).optional(),
  transmission: z.number().min(0).max(0.95).optional(),
  emissive: hexColorSchema.optional(),
  emissiveIntensity: z.number().min(0).max(5).optional(),
  textureType: z.enum(TEXTURE_VALUES).optional(),
});

const viewportBodySchema = z.object({
  cameraPreset: z.enum(['perspective', 'front', 'right', 'top', 'frame']).optional(),
  shadingMode: z.enum(SHADING_VALUES).optional(),
  lightingPreset: z.enum(LIGHTING_VALUES).optional(),
});

const importAnimBodySchema = z.object({
  clipJson: z.string().min(2).max(500_000),
  targetObjectId: z.string().optional(),
  play: z.boolean().optional(),
});

const captureBodySchema = z.object({
  kind: z.enum(['photo', 'video']),
});

export interface ConnectorExecutionResult {
  ok: boolean;
  status: number;
  data?: unknown;
  error?: string;
}

export function executeConnectorTool(
  store: StudioStateStore,
  tool: string,
  rawArgs: unknown = {}
): ConnectorExecutionResult {
  const argsObj = rawArgs && typeof rawArgs === 'object' ? rawArgs : {};

  switch (tool) {
    case 'get_scene': {
      store.recordAgentActivity('get_scene', `Read scene (${store.state.objects.length} objects)`);
      return { ok: true, status: 200, data: getSceneSummary(store) };
    }

    case 'add_object': {
      const parsed = addObjectBodySchema.safeParse(argsObj);
      if (!parsed.success) {
        return { ok: false, status: 400, error: parsed.error.issues[0]?.message ?? 'Invalid add_object arguments' };
      }
      if (store.state.objects.length >= 60) {
        return { ok: false, status: 400, error: 'Scene object limit (60) reached.' };
      }
      const args = parsed.data;
      const isLight = args.primitive === 'point_light' || args.primitive === 'spot_light';
      const id = `obj-${Date.now()}-${randomUUID().slice(0, 4)}`;
      const obj: ServerSceneObject = {
        id,
        name: args.name ?? args.primitive,
        primitive: args.primitive,
        visible: true,
        position: args.position ?? (isLight ? [1.8, 3.2, 1.8] : [0, 0, 0]),
        rotation: args.rotation ?? [0, 0, 0],
        scale: args.scale ?? [1, 1, 1],
        material: makeDefaultMaterial({
          color: args.color ?? (isLight ? '#fde047' : '#e87d0d'),
          metalness: args.metalness ?? 0.35,
          roughness: args.roughness ?? 0.38,
          lightIntensity: isLight ? 18 : undefined,
          lightDistance: isLight ? 18 : undefined,
        }),
        modifiers: { ...DEFAULT_MODIFIERS },
      };
      store.state.objects.push(obj);
      store.state.selectedId = id;
      store.commitAgentMutation('add_object', `Added ${obj.name} (${obj.primitive})`);
      return { ok: true, status: 200, data: { id: obj.id, name: obj.name, primitive: obj.primitive } };
    }

    case 'transform_object': {
      const parsed = transformObjectBodySchema.safeParse(argsObj);
      if (!parsed.success) {
        return { ok: false, status: 400, error: parsed.error.issues[0]?.message ?? 'Invalid transform arguments' };
      }
      const args = parsed.data;
      const target = store.findObject(args.objectId === 'selected' ? undefined : args.objectId, args.name);
      if (!target) return { ok: false, status: 404, error: 'Target object not found.' };
      if (args.position) target.position = args.position;
      if (args.rotation) target.rotation = args.rotation;
      if (args.scale) target.scale = args.scale;
      if (typeof args.visible === 'boolean') target.visible = args.visible;
      if (args.newName) target.name = args.newName;
      store.state.selectedId = target.id;
      store.commitAgentMutation('transform_object', `Transformed ${target.name}`);
      return {
        ok: true,
        status: 200,
        data: { id: target.id, position: target.position, rotation: target.rotation, scale: target.scale },
      };
    }

    case 'delete_object': {
      const parsed = deleteObjectBodySchema.safeParse(argsObj);
      if (!parsed.success) {
        return { ok: false, status: 400, error: 'Invalid delete_object arguments' };
      }
      const args = parsed.data;
      const target = store.findObject(args.objectId === 'selected' ? undefined : args.objectId, args.name);
      if (!target) return { ok: false, status: 404, error: 'Object not found.' };
      store.state.objects = store.state.objects.filter((o) => o.id !== target.id);
      if (store.state.selectedId === target.id) {
        store.state.selectedId = store.state.objects[0]?.id ?? null;
      }
      store.commitAgentMutation('delete_object', `Deleted ${target.name}`);
      return { ok: true, status: 200, data: { deletedId: target.id, name: target.name } };
    }

    case 'set_keyframes': {
      const parsed = setKeyframesBodySchema.safeParse(argsObj);
      if (!parsed.success) {
        return { ok: false, status: 400, error: parsed.error.issues[0]?.message ?? 'Invalid keyframes arguments' };
      }
      const args = parsed.data;
      const target = store.findObject(args.objectId === 'selected' ? undefined : args.objectId, args.name);
      if (!target) return { ok: false, status: 404, error: 'Target object not found.' };
      const normalized: ServerKeyframe[] = args.keyframes.map((k) => ({
        frame: Math.round(k.frame),
        position: k.position ?? [...target.position],
        rotation: k.rotation ?? [...target.rotation],
        scale: k.scale ?? [...target.scale],
      }));
      if (args.replaceAll) {
        target.keyframes = normalized.sort((a, b) => a.frame - b.frame);
      } else {
        const merged = new Map<number, ServerKeyframe>();
        (target.keyframes ?? []).forEach((k) => merged.set(Math.round(k.frame), k));
        normalized.forEach((k) => merged.set(k.frame, k));
        target.keyframes = Array.from(merged.values()).sort((a, b) => a.frame - b.frame);
      }
      const maxFrame = Math.max(store.state.timeline.totalFrames, ...target.keyframes.map((k) => k.frame));
      store.state.timeline.totalFrames = Math.min(2400, maxFrame);
      if (args.easing) store.state.timeline.easing = args.easing;
      if (typeof args.play === 'boolean') store.state.timeline.playing = args.play;
      store.state.selectedId = target.id;
      store.commitAgentMutation('set_keyframes', `Set ${normalized.length} keyframes on ${target.name}`);
      return {
        ok: true,
        status: 200,
        data: { objectId: target.id, keyframeCount: target.keyframes.length, playing: store.state.timeline.playing },
      };
    }

    case 'apply_animation_preset': {
      const parsed = applyPresetBodySchema.safeParse(argsObj);
      if (!parsed.success) {
        return { ok: false, status: 400, error: parsed.error.issues[0]?.message ?? 'Invalid animation preset arguments' };
      }
      const args = parsed.data;
      const target = store.findObject(args.objectId === 'selected' ? undefined : args.objectId, args.name);
      if (!target) return { ok: false, status: 404, error: 'Target object not found.' };
      const frames = Math.round(args.totalFrames ?? store.state.timeline.totalFrames);
      const { keyframes, easing } = buildPresetKeyframes(args.preset, target, frames);
      target.keyframes = keyframes;
      store.state.timeline.totalFrames = frames;
      store.state.timeline.easing = easing;
      store.state.timeline.currentFrame = 1;
      store.state.timeline.playing = args.play ?? true;
      store.state.selectedId = target.id;
      store.commitAgentMutation('apply_animation_preset', `Applied ${args.preset} to ${target.name}`);
      return {
        ok: true,
        status: 200,
        data: {
          objectId: target.id,
          name: target.name,
          preset: args.preset,
          keyframeCount: keyframes.length,
          playing: store.state.timeline.playing,
        },
      };
    }

    case 'clear_keyframes': {
      const parsed = clearKeyframesBodySchema.safeParse(argsObj);
      if (!parsed.success) {
        return { ok: false, status: 400, error: 'Invalid clear_keyframes arguments' };
      }
      const args = parsed.data;
      if (args.clearAll) {
        store.state.objects.forEach((o) => {
          o.keyframes = undefined;
        });
        store.state.timeline.playing = false;
        store.commitAgentMutation('clear_keyframes', 'Cleared all scene animations');
        return { ok: true, status: 200, data: { clearedAll: true } };
      }
      const target = store.findObject(args.objectId === 'selected' ? undefined : args.objectId, args.name);
      if (!target) return { ok: false, status: 404, error: 'Object not found.' };
      target.keyframes = undefined;
      store.commitAgentMutation('clear_keyframes', `Cleared keyframes on ${target.name}`);
      return { ok: true, status: 200, data: { clearedObjectId: target.id } };
    }

    case 'control_timeline': {
      const parsed = controlTimelineBodySchema.safeParse(argsObj);
      if (!parsed.success) {
        return { ok: false, status: 400, error: parsed.error.issues[0]?.message ?? 'Invalid timeline arguments' };
      }
      const args = parsed.data;
      if (typeof args.playing === 'boolean') store.state.timeline.playing = args.playing;
      if (typeof args.totalFrames === 'number') store.state.timeline.totalFrames = Math.round(args.totalFrames);
      if (typeof args.currentFrame === 'number') {
        store.state.timeline.currentFrame = Math.min(
          store.state.timeline.totalFrames,
          Math.max(1, Math.round(args.currentFrame))
        );
      }
      if (typeof args.fps === 'number') store.state.timeline.fps = Math.round(args.fps);
      if (typeof args.loop === 'boolean') store.state.timeline.loop = args.loop;
      if (args.easing) store.state.timeline.easing = args.easing;
      store.commitAgentMutation(
        'control_timeline',
        `Timeline ${store.state.timeline.playing ? 'playing' : 'paused'} @ F${store.state.timeline.currentFrame}`
      );
      return { ok: true, status: 200, data: store.state.timeline };
    }

    case 'update_material': {
      const parsed = updateMaterialBodySchema.safeParse(argsObj);
      if (!parsed.success) {
        return { ok: false, status: 400, error: parsed.error.issues[0]?.message ?? 'Invalid material arguments' };
      }
      const args = parsed.data;
      const target = store.findObject(args.objectId === 'selected' ? undefined : args.objectId, args.name);
      if (!target) return { ok: false, status: 404, error: 'Object not found.' };
      if (args.color) target.material.color = args.color;
      if (typeof args.metalness === 'number') target.material.metalness = args.metalness;
      if (typeof args.roughness === 'number') target.material.roughness = args.roughness;
      if (typeof args.clearcoat === 'number') target.material.clearcoat = args.clearcoat;
      if (typeof args.transmission === 'number') target.material.transmission = args.transmission;
      if (args.emissive) target.material.emissive = args.emissive;
      if (typeof args.emissiveIntensity === 'number') {
        target.material.emissiveIntensity = args.emissiveIntensity;
        if (args.emissiveIntensity > 0 && target.material.emissive === '#000000') {
          target.material.emissive = target.material.color;
        }
      }
      if (args.textureType) target.material.textureType = args.textureType;
      store.state.selectedId = target.id;
      store.commitAgentMutation('update_material', `Updated shader on ${target.name}`);
      return { ok: true, status: 200, data: { objectId: target.id, material: target.material } };
    }

    case 'set_camera_and_shading': {
      const parsed = viewportBodySchema.safeParse(argsObj);
      if (!parsed.success) {
        return { ok: false, status: 400, error: parsed.error.issues[0]?.message ?? 'Invalid viewport arguments' };
      }
      const args = parsed.data;
      if (args.shadingMode) store.state.shadingMode = args.shadingMode;
      if (args.lightingPreset) store.state.world.lightingPreset = args.lightingPreset;
      store.commitAgentMutation(
        'set_camera_and_shading',
        `Viewport${args.shadingMode ? ` ${args.shadingMode}` : ''}${args.cameraPreset ? ` cam=${args.cameraPreset}` : ''}`
      );
      if (args.cameraPreset) {
        store.broadcastEvent('viewport_command', { type: 'camera', preset: args.cameraPreset });
      }
      return {
        ok: true,
        status: 200,
        data: {
          shadingMode: store.state.shadingMode,
          lightingPreset: store.state.world.lightingPreset,
          cameraPreset: args.cameraPreset ?? null,
        },
      };
    }

    case 'import_animation_json': {
      const parsed = importAnimBodySchema.safeParse(argsObj);
      if (!parsed.success) {
        return { ok: false, status: 400, error: parsed.error.issues[0]?.message ?? 'Invalid import_animation_json arguments' };
      }
      const args = parsed.data;
      let docRaw: unknown;
      try {
        docRaw = JSON.parse(args.clipJson);
      } catch {
        return { ok: false, status: 400, error: 'Invalid JSON in clipJson.' };
      }
      if (!docRaw || typeof docRaw !== 'object') {
        return { ok: false, status: 400, error: 'clipJson must be a JSON object.' };
      }
      const doc = docRaw as {
        fps?: number;
        totalFrames?: number;
        easing?: AnimationEasing;
        tracks?: Array<{ objectName?: string; keyframes?: ServerKeyframe[] }>;
      };
      if (!Array.isArray(doc.tracks) || doc.tracks.length === 0) {
        return { ok: false, status: 400, error: 'clipJson must contain a non-empty tracks array.' };
      }
      let appliedCount = 0;
      const explicitTarget = args.targetObjectId ? store.findObject(args.targetObjectId) : undefined;
      for (const track of doc.tracks) {
        if (!Array.isArray(track.keyframes) || track.keyframes.length === 0) continue;
        const target =
          explicitTarget ??
          store.findObject(undefined, track.objectName) ??
          store.findObject(store.state.selectedId ?? undefined);
        if (target) {
          target.keyframes = track.keyframes.map((k) => ({
            frame: Math.max(1, Math.round(Number(k.frame) || 1)),
            position: k.position ?? [...target.position],
            rotation: k.rotation ?? [...target.rotation],
            scale: k.scale ?? [...target.scale],
          }));
          appliedCount += 1;
        }
      }
      if (typeof doc.fps === 'number') store.state.timeline.fps = Math.max(6, Math.min(60, Math.round(doc.fps)));
      if (typeof doc.totalFrames === 'number') {
        store.state.timeline.totalFrames = Math.max(12, Math.min(2400, Math.round(doc.totalFrames)));
      }
      if (doc.easing && (EASING_VALUES as readonly string[]).includes(doc.easing)) {
        store.state.timeline.easing = doc.easing;
      }
      if (typeof args.play === 'boolean') store.state.timeline.playing = args.play;
      store.commitAgentMutation('import_animation_json', `Imported ${appliedCount} animation track(s)`);
      return { ok: true, status: 200, data: { appliedTracks: appliedCount } };
    }

    case 'trigger_capture': {
      const parsed = captureBodySchema.safeParse(argsObj);
      if (!parsed.success) {
        return { ok: false, status: 400, error: 'kind must be "photo" or "video".' };
      }
      if (store.sseClients.size === 0) {
        return {
          ok: false,
          status: 409,
          error: 'No active browser viewport connected to capture from.',
        };
      }
      store.recordAgentActivity('trigger_capture', `Requested viewport ${parsed.data.kind} capture`);
      store.broadcastEvent('viewport_command', { type: 'capture', kind: parsed.data.kind });
      return {
        ok: true,
        status: 200,
        data: { dispatched: parsed.data.kind, connectedViewports: store.sseClients.size },
      };
    }

    default:
      return { ok: false, status: 404, error: `Unknown studio tool: ${tool}` };
  }
}
