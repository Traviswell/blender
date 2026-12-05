import {
  LightingPreset,
  MaterialConfig,
  MeshPrimitiveType,
  ModifierConfig,
  ProportionalEditSettings,
  SceneObjectData,
  SculptSettings,
  ShadingMode,
  TimelineState,
  WorldSettings,
} from '../types/scene';

export const DEFAULT_MODIFIERS: ModifierConfig = {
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

export const DEFAULT_SCULPT_SETTINGS: SculptSettings = {
  brush: 'draw',
  radius: 0.42,
  strength: 0.22,
  invert: false,
  symmetryX: false,
};

export const DEFAULT_PROPORTIONAL_EDIT: ProportionalEditSettings = {
  enabled: false,
  radius: 0.75,
};

export const INITIAL_TIMELINE_STATE: TimelineState = {
  playing: true,
  currentFrame: 1,
  totalFrames: 120,
  fps: 24,
  loop: true,
  easing: 'linear',
};

export const MATERIAL_PRESETS: Array<{ label: string; config: Partial<MaterialConfig> }> = [
  {
    label: 'Blender Clay',
    config: {
      color: '#d4875e',
      metalness: 0.05,
      roughness: 0.62,
      clearcoat: 0.1,
      transmission: 0,
      emissive: '#000000',
      emissiveIntensity: 0,
      textureType: 'none',
    },
  },
  {
    label: 'Anodized Orange',
    config: {
      color: '#e87d0d',
      metalness: 0.75,
      roughness: 0.26,
      clearcoat: 0.4,
      transmission: 0,
      emissive: '#000000',
      emissiveIntensity: 0,
      textureType: 'brushed',
    },
  },
  {
    label: 'Brushed Steel',
    config: {
      color: '#b4bcc8',
      metalness: 0.92,
      roughness: 0.22,
      clearcoat: 0.2,
      transmission: 0,
      emissive: '#000000',
      emissiveIntensity: 0,
      textureType: 'brushed',
    },
  },
  {
    label: 'Gold 24K',
    config: {
      color: '#fbbf24',
      metalness: 0.96,
      roughness: 0.18,
      clearcoat: 0.35,
      transmission: 0,
      emissive: '#000000',
      emissiveIntensity: 0,
      textureType: 'none',
    },
  },
  {
    label: 'Jade Ceramic',
    config: {
      color: '#10b981',
      metalness: 0.05,
      roughness: 0.14,
      clearcoat: 0.95,
      transmission: 0.22,
      ior: 1.54,
      emissive: '#000000',
      emissiveIntensity: 0,
      textureType: 'stone',
    },
  },
  {
    label: 'Optical Glass',
    config: {
      color: '#e0f2fe',
      metalness: 0.0,
      roughness: 0.06,
      clearcoat: 1.0,
      transmission: 0.92,
      ior: 1.52,
      emissive: '#000000',
      emissiveIntensity: 0,
      textureType: 'none',
    },
  },
  {
    label: 'Carbon Weave',
    config: {
      color: '#3f3f46',
      metalness: 0.35,
      roughness: 0.32,
      clearcoat: 0.8,
      transmission: 0,
      emissive: '#000000',
      emissiveIntensity: 0,
      textureType: 'carbon',
    },
  },
  {
    label: 'Matte Rubber',
    config: {
      color: '#27272a',
      metalness: 0.0,
      roughness: 0.88,
      clearcoat: 0.0,
      transmission: 0,
      emissive: '#000000',
      emissiveIntensity: 0,
      textureType: 'none',
    },
  },
  {
    label: 'Amber Neon',
    config: {
      color: '#f59e0b',
      metalness: 0.1,
      roughness: 0.3,
      clearcoat: 0.6,
      transmission: 0,
      emissive: '#f59e0b',
      emissiveIntensity: 1.1,
      textureType: 'none',
    },
  },
];

export const PRIMITIVE_CATALOG: Array<{
  type: Exclude<MeshPrimitiveType, 'imported'>;
  label: string;
  defaultColor: string;
}> = [
  { type: 'cow', label: 'Dairy Cow', defaultColor: '#f8fafc' },
  { type: 'police_car', label: 'Police Car', defaultColor: '#18181b' },
  { type: 'highway', label: 'Highway Track', defaultColor: '#27272a' },
  { type: 'suzanne', label: 'Suzanne Bust', defaultColor: '#e87d0d' },
  { type: 'cube', label: 'Bevel Cube', defaultColor: '#a1a1aa' },
  { type: 'uv_sphere', label: 'UV Sphere', defaultColor: '#60a5fa' },
  { type: 'ico_sphere', label: 'Ico Sphere', defaultColor: '#34d399' },
  { type: 'cylinder', label: 'Cylinder', defaultColor: '#f472b6' },
  { type: 'cone', label: 'Cone', defaultColor: '#fbbf24' },
  { type: 'torus', label: 'Torus Ring', defaultColor: '#a78bfa' },
  { type: 'torus_knot', label: 'Torus Knot', defaultColor: '#fb7185' },
  { type: 'capsule', label: 'Capsule', defaultColor: '#38bdf8' },
  { type: 'gem', label: 'Octa Gem', defaultColor: '#c084fc' },
  { type: 'turntable', label: 'Turntable', defaultColor: '#e87d0d' },
  { type: 'plane', label: 'Ground Plane', defaultColor: '#52525b' },
  { type: 'point_light', label: 'Point Light', defaultColor: '#fde047' },
  { type: 'spot_light', label: 'Spot Light', defaultColor: '#93c5fd' },
];

function buildOvalChaseKeyframes(options: {
  phaseOffset: number;
  baseLane: number;
  weaveAmp: number;
  weaveCycles: number;
  hopAmp: number;
  hopCycles: number;
  bankDeg: number;
  scale: [number, number, number];
}) {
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
      position: [x, y, z] as [number, number, number],
      rotation: [0, Number(yaw.toFixed(1)), roll] as [number, number, number],
      scale: [...options.scale] as [number, number, number],
    };
  });
}

function baseMaterial(overrides: Partial<MaterialConfig> = {}): MaterialConfig {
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

export const COW_CHASE_OBJECTS: SceneObjectData[] = [
  {
    id: 'obj-highway',
    name: 'Highway Loop',
    primitive: 'highway',
    visible: true,
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    material: baseMaterial({ color: '#27272a', metalness: 0.1, roughness: 0.85, clearcoat: 0.05 }),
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
    material: baseMaterial({ color: '#f8fafc', metalness: 0.04, roughness: 0.62, clearcoat: 0.1 }),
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
    material: baseMaterial({ color: '#18181b', metalness: 0.6, roughness: 0.2, clearcoat: 0.92 }),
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
    material: baseMaterial({ color: '#18181b', metalness: 0.6, roughness: 0.2, clearcoat: 0.92 }),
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
    material: baseMaterial({
      color: '#fef08a',
      emissive: '#fef08a',
      emissiveIntensity: 1,
      lightIntensity: 28,
      lightDistance: 24,
    }),
    modifiers: { ...DEFAULT_MODIFIERS },
    keyframes: buildOvalChaseKeyframes({
      phaseOffset: -0.1,
      baseLane: -1.4,
      weaveAmp: 0.2,
      weaveCycles: 2,
      hopAmp: 0.1,
      hopCycles: 2,
      bankDeg: 0,
      scale: [1, 1, 1],
    }).map((k) => ({ ...k, position: [k.position[0], 5.6, k.position[2]] })),
  },
];

export const SUZANNE_STUDIO_OBJECTS: SceneObjectData[] = [
  {
    id: 'obj-turntable',
    name: 'Studio Turntable',
    primitive: 'turntable',
    visible: true,
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    material: baseMaterial({ color: '#e87d0d', metalness: 0.78, roughness: 0.26, clearcoat: 0.4 }),
    modifiers: { ...DEFAULT_MODIFIERS, subdivision: 1, bevel: 0.05 },
  },
  {
    id: 'obj-suzanne',
    name: 'Suzanne Bust',
    primitive: 'suzanne',
    visible: true,
    position: [0, 0.18, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    material: baseMaterial({ color: '#e87d0d', metalness: 0.35, roughness: 0.36, clearcoat: 0.45 }),
    modifiers: { ...DEFAULT_MODIFIERS, subdivision: 1 },
    keyframes: [
      { frame: 1, position: [0, 0.18, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
      { frame: 60, position: [0, 0.42, 0], rotation: [0, 180, 0], scale: [1, 1, 1] },
      { frame: 120, position: [0, 0.18, 0], rotation: [0, 360, 0], scale: [1, 1, 1] },
    ],
  },
  {
    id: 'obj-cube',
    name: 'Bevel Cube',
    primitive: 'cube',
    visible: true,
    position: [-2.15, 0, -0.55],
    rotation: [0, 28, 0],
    scale: [0.85, 0.85, 0.85],
    material: baseMaterial({
      color: '#9ca3af',
      metalness: 0.65,
      roughness: 0.28,
      clearcoat: 0.3,
      textureType: 'brushed',
    }),
    modifiers: { ...DEFAULT_MODIFIERS, subdivision: 1, bevel: 0.1 },
  },
  {
    id: 'obj-torus',
    name: 'Torus Ring',
    primitive: 'torus',
    visible: true,
    position: [2.15, 0, -0.45],
    rotation: [0, -24, 0],
    scale: [0.8, 0.8, 0.8],
    material: baseMaterial({ color: '#60a5fa', metalness: 0.5, roughness: 0.22, clearcoat: 0.8 }),
    modifiers: { ...DEFAULT_MODIFIERS, subdivision: 1 },
  },
];

export const INITIAL_SCENE_OBJECTS: SceneObjectData[] = COW_CHASE_OBJECTS;

export const INITIAL_WORLD_SETTINGS: WorldSettings = {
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
};

export const LIGHTING_RIG_PRESETS: Record<
  LightingPreset,
  {
    label: string;
    keyColor: string;
    rimColor: string;
    skyColor: string;
    groundColor: string;
    keyIntensity: number;
    rimIntensity: number;
  }
> = {
  studio: {
    label: 'Studio 3-Point',
    keyColor: '#fff5e4',
    rimColor: '#93c5fd',
    skyColor: '#cbd5e1',
    groundColor: '#27272a',
    keyIntensity: 2.4,
    rimIntensity: 1.4,
  },
  golden: {
    label: 'Golden Hour',
    keyColor: '#ffbe7b',
    rimColor: '#7dd3fc',
    skyColor: '#fde68a',
    groundColor: '#3b2618',
    keyIntensity: 2.9,
    rimIntensity: 1.2,
  },
  noir: {
    label: 'Dramatic Rim',
    keyColor: '#e2e8f0',
    rimColor: '#f59e0b',
    skyColor: '#64748b',
    groundColor: '#09090b',
    keyIntensity: 1.6,
    rimIntensity: 2.6,
  },
  clay: {
    label: 'Soft Clay',
    keyColor: '#ffffff',
    rimColor: '#e4e4e7',
    skyColor: '#f4f4f5',
    groundColor: '#3f3f46',
    keyIntensity: 2.1,
    rimIntensity: 0.9,
  },
};

export const BG_TONES: Record<WorldSettings['bgTone'], string> = {
  dark: '#18181b',
  mid: '#26272c',
  studio: '#32343b',
};

export interface SceneTemplate {
  id: string;
  label: string;
  shadingMode: ShadingMode;
  selectedId: string;
  autoPlay?: boolean;
  objects: SceneObjectData[];
  world: WorldSettings;
}

export const SCENE_TEMPLATES: SceneTemplate[] = [
  {
    id: 'cow_chase',
    label: 'Cow Police Chase',
    shadingMode: 'material',
    selectedId: 'obj-cow',
    autoPlay: true,
    objects: COW_CHASE_OBJECTS,
    world: INITIAL_WORLD_SETTINGS,
  },
  {
    id: 'studio',
    label: 'Suzanne Studio',
    shadingMode: 'material',
    selectedId: 'obj-suzanne',
    autoPlay: true,
    objects: SUZANNE_STUDIO_OBJECTS,
    world: {
      ...INITIAL_WORLD_SETTINGS,
      lightingPreset: 'studio',
      keyIntensity: 2.4,
      rimIntensity: 1.4,
      showGrid: true,
      showAxes: true,
    },
  },
  {
    id: 'sculpt_clay',
    label: 'Sculpt Bust',
    shadingMode: 'matcap',
    selectedId: 'tpl-sculpt-sphere',
    objects: [
      {
        id: 'tpl-sculpt-sphere',
        name: 'Clay Sphere',
        primitive: 'uv_sphere',
        visible: true,
        position: [0, 0.35, 0],
        rotation: [0, 0, 0],
        scale: [1.15, 1.25, 1.15],
        material: {
          color: '#d4875e',
          metalness: 0.05,
          roughness: 0.62,
          clearcoat: 0.1,
          transmission: 0,
          ior: 1.5,
          emissive: '#000000',
          emissiveIntensity: 0,
          flatShading: false,
          wireframeOverlay: false,
          textureType: 'none',
          textureRepeat: 2,
          bumpScale: 0.02,
        },
        modifiers: { ...DEFAULT_MODIFIERS, subdivision: 2 },
      },
      {
        id: 'tpl-sculpt-base',
        name: 'Sculpt Pedestal',
        primitive: 'cylinder',
        visible: true,
        position: [0, 0, 0],
        rotation: [0, 0, 0],
        scale: [1.1, 0.28, 1.1],
        material: {
          color: '#3f3f46',
          metalness: 0.2,
          roughness: 0.72,
          clearcoat: 0.1,
          transmission: 0,
          ior: 1.5,
          emissive: '#000000',
          emissiveIntensity: 0,
          flatShading: false,
          wireframeOverlay: false,
          textureType: 'stone',
          textureRepeat: 2,
          bumpScale: 0.02,
        },
        modifiers: { ...DEFAULT_MODIFIERS, subdivision: 1 },
      },
    ],
    world: {
      ...INITIAL_WORLD_SETTINGS,
      lightingPreset: 'clay',
      keyIntensity: 2.1,
      rimIntensity: 0.9,
      bgTone: 'mid',
    },
  },
  {
    id: 'product_glass',
    label: 'Glass & Gold',
    shadingMode: 'rendered',
    selectedId: 'tpl-glass-knot',
    objects: [
      {
        id: 'tpl-glass-stage',
        name: 'Studio Turntable',
        primitive: 'turntable',
        visible: true,
        position: [0, 0, 0],
        rotation: [0, 0, 0],
        scale: [1.15, 1, 1.15],
        material: {
          color: '#27272a',
          metalness: 0.65,
          roughness: 0.25,
          clearcoat: 0.7,
          transmission: 0,
          ior: 1.5,
          emissive: '#000000',
          emissiveIntensity: 0,
          flatShading: false,
          wireframeOverlay: false,
          textureType: 'carbon',
          textureRepeat: 3,
          bumpScale: 0.02,
        },
        modifiers: { ...DEFAULT_MODIFIERS, subdivision: 2 },
      },
      {
        id: 'tpl-glass-knot',
        name: 'Crystal Knot',
        primitive: 'torus_knot',
        visible: true,
        position: [0, 0.25, 0],
        rotation: [0, 20, 0],
        scale: [1, 1, 1],
        material: {
          color: '#e0f2fe',
          metalness: 0,
          roughness: 0.06,
          clearcoat: 1,
          transmission: 0.9,
          ior: 1.54,
          emissive: '#000000',
          emissiveIntensity: 0,
          flatShading: false,
          wireframeOverlay: false,
          textureType: 'none',
          textureRepeat: 2,
          bumpScale: 0.02,
        },
        modifiers: { ...DEFAULT_MODIFIERS, subdivision: 2 },
      },
      {
        id: 'tpl-gold-gems',
        name: 'Gold Gems Ring',
        primitive: 'gem',
        visible: true,
        position: [0, 0.22, 0],
        rotation: [0, 0, 0],
        scale: [0.38, 0.38, 0.38],
        material: {
          color: '#fbbf24',
          metalness: 0.96,
          roughness: 0.16,
          clearcoat: 0.4,
          transmission: 0,
          ior: 1.5,
          emissive: '#000000',
          emissiveIntensity: 0,
          flatShading: true,
          wireframeOverlay: false,
          textureType: 'none',
          textureRepeat: 2,
          bumpScale: 0.02,
        },
        modifiers: { ...DEFAULT_MODIFIERS, subdivision: 0, arrayCount: 5, arrayOffset: 2.2, arrayRadial: true },
      },
      {
        id: 'tpl-glass-light',
        name: 'Warm Accent Light',
        primitive: 'point_light',
        visible: true,
        position: [2.2, 3.2, 2.2],
        rotation: [0, 0, 0],
        scale: [1, 1, 1],
        material: {
          color: '#fde047',
          metalness: 0,
          roughness: 0.5,
          clearcoat: 0,
          transmission: 0,
          ior: 1.5,
          emissive: '#fde047',
          emissiveIntensity: 1,
          flatShading: false,
          wireframeOverlay: false,
          textureType: 'none',
          textureRepeat: 2,
          bumpScale: 0.02,
          lightIntensity: 24,
          lightDistance: 20,
        },
        modifiers: { ...DEFAULT_MODIFIERS },
      },
    ],
    world: {
      ...INITIAL_WORLD_SETTINGS,
      lightingPreset: 'noir',
      keyIntensity: 1.6,
      rimIntensity: 2.6,
      bgTone: 'dark',
    },
  },
  {
    id: 'empty',
    label: 'Empty Stage',
    shadingMode: 'solid',
    selectedId: 'tpl-empty-ground',
    objects: [
      {
        id: 'tpl-empty-ground',
        name: 'Ground Plane',
        primitive: 'plane',
        visible: true,
        position: [0, 0, 0],
        rotation: [0, 0, 0],
        scale: [2, 1, 2],
        material: {
          color: '#52525b',
          metalness: 0.1,
          roughness: 0.85,
          clearcoat: 0,
          transmission: 0,
          ior: 1.5,
          emissive: '#000000',
          emissiveIntensity: 0,
          flatShading: false,
          wireframeOverlay: false,
          textureType: 'checker',
          textureRepeat: 4,
          bumpScale: 0.01,
        },
        modifiers: { ...DEFAULT_MODIFIERS, subdivision: 0 },
      },
    ],
    world: INITIAL_WORLD_SETTINGS,
  },
];
