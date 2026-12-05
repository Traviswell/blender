import {
  AnimationClipDocument,
  AnimationEasing,
  AnimationPresetId,
  KeyframeData,
  SceneObjectData,
  TimelineState,
} from '../types/scene';

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeProgress(t: number, easing: AnimationEasing): number {
  const c = Math.max(0, Math.min(1, t));
  if (easing === 'linear') return c;
  if (easing === 'bounce') {
    const n1 = 7.5625;
    const d1 = 2.75;
    if (c < 1 / d1) {
      return n1 * c * c;
    } else if (c < 2 / d1) {
      const u = c - 1.5 / d1;
      return n1 * u * u + 0.75;
    } else if (c < 2.5 / d1) {
      const u = c - 2.25 / d1;
      return n1 * u * u + 0.9375;
    } else {
      const u = c - 2.625 / d1;
      return n1 * u * u + 0.984375;
    }
  }
  return c * c * (3 - 2 * c);
}

export function evaluateKeyframesAtFrame(
  keyframes: KeyframeData[] | undefined,
  frame: number,
  easing: AnimationEasing = 'smooth'
): {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
} | null {
  if (!keyframes || keyframes.length === 0) return null;

  const sorted = [...keyframes].sort((a, b) => a.frame - b.frame);
  if (frame <= sorted[0].frame) {
    return {
      position: [...sorted[0].position],
      rotation: [...sorted[0].rotation],
      scale: [...sorted[0].scale],
    };
  }
  const last = sorted[sorted.length - 1];
  if (frame >= last.frame) {
    return {
      position: [...last.position],
      rotation: [...last.rotation],
      scale: [...last.scale],
    };
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const k0 = sorted[i];
    const k1 = sorted[i + 1];
    if (frame >= k0.frame && frame <= k1.frame) {
      const span = Math.max(1, k1.frame - k0.frame);
      const t = easeProgress((frame - k0.frame) / span, easing);
      return {
        position: [
          Number(lerp(k0.position[0], k1.position[0], t).toFixed(3)),
          Number(lerp(k0.position[1], k1.position[1], t).toFixed(3)),
          Number(lerp(k0.position[2], k1.position[2], t).toFixed(3)),
        ],
        rotation: [
          Number(lerp(k0.rotation[0], k1.rotation[0], t).toFixed(2)),
          Number(lerp(k0.rotation[1], k1.rotation[1], t).toFixed(2)),
          Number(lerp(k0.rotation[2], k1.rotation[2], t).toFixed(2)),
        ],
        scale: [
          Number(lerp(k0.scale[0], k1.scale[0], t).toFixed(3)),
          Number(lerp(k0.scale[1], k1.scale[1], t).toFixed(3)),
          Number(lerp(k0.scale[2], k1.scale[2], t).toFixed(3)),
        ],
      };
    }
  }

  return null;
}

export const ANIMATION_PRESETS: Array<{
  id: AnimationPresetId;
  label: string;
  easing: AnimationEasing;
}> = [
  { id: 'turntable_360', label: '360° Spin', easing: 'linear' },
  { id: 'hover_bob', label: 'Hover Bob', easing: 'smooth' },
  { id: 'bounce_drop', label: 'Bounce Drop', easing: 'bounce' },
  { id: 'pulse_scale', label: 'Pulse Scale', easing: 'smooth' },
  { id: 'swing_pendulum', label: 'Swing', easing: 'smooth' },
  { id: 'orbit_loop', label: 'Orbit Loop', easing: 'linear' },
];

export function generateAnimationPresetKeyframes(
  preset: AnimationPresetId,
  basePose: {
    position: [number, number, number];
    rotation: [number, number, number];
    scale: [number, number, number];
  },
  totalFrames = 120
): { keyframes: KeyframeData[]; easing: AnimationEasing } {
  const end = Math.max(12, Math.round(totalFrames));
  const q1 = Math.max(2, Math.round(end * 0.25));
  const mid = Math.max(3, Math.round(end * 0.5));
  const q3 = Math.max(4, Math.round(end * 0.75));
  const [px, py, pz] = basePose.position;
  const [rx, ry, rz] = basePose.rotation;
  const [sx, sy, sz] = basePose.scale;

  switch (preset) {
    case 'turntable_360':
      return {
        easing: 'linear',
        keyframes: [
          { frame: 1, position: [px, py, pz], rotation: [rx, ry, rz], scale: [sx, sy, sz] },
          {
            frame: mid,
            position: [px, py, pz],
            rotation: [rx, ry + 180, rz],
            scale: [sx, sy, sz],
          },
          {
            frame: end,
            position: [px, py, pz],
            rotation: [rx, ry + 360, rz],
            scale: [sx, sy, sz],
          },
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
            scale: [
              Number((sx * 1.12).toFixed(3)),
              Number((sy * 0.86).toFixed(3)),
              Number((sz * 1.12).toFixed(3)),
            ],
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
            scale: [
              Number((sx * 1.32).toFixed(3)),
              Number((sy * 1.32).toFixed(3)),
              Number((sz * 1.32).toFixed(3)),
            ],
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

export function reverseKeyframes(keyframes: KeyframeData[], totalFrames: number): KeyframeData[] {
  if (keyframes.length === 0) return [];
  const maxFrame = Math.max(
    totalFrames,
    ...keyframes.map((k) => Math.round(k.frame))
  );
  return keyframes
    .map((k) => ({
      ...k,
      frame: Math.max(1, maxFrame - Math.round(k.frame) + 1),
      position: [...k.position] as [number, number, number],
      rotation: [...k.rotation] as [number, number, number],
      scale: [...k.scale] as [number, number, number],
    }))
    .sort((a, b) => a.frame - b.frame);
}

export function scaleKeyframeTiming(
  keyframes: KeyframeData[],
  factor: number,
  maxTotalFrames = 600
): KeyframeData[] {
  if (keyframes.length === 0) return [];
  const dedup = new Map<number, KeyframeData>();
  keyframes.forEach((k) => {
    const nextFrame = Math.max(1, Math.min(maxTotalFrames, Math.round(1 + (k.frame - 1) * factor)));
    dedup.set(nextFrame, {
      frame: nextFrame,
      position: [...k.position],
      rotation: [...k.rotation],
      scale: [...k.scale],
    });
  });
  return Array.from(dedup.values()).sort((a, b) => a.frame - b.frame);
}

export function shiftKeyframes(
  keyframes: KeyframeData[],
  deltaFrames: number,
  maxTotalFrames = 600
): KeyframeData[] {
  if (keyframes.length === 0) return [];
  return keyframes
    .map((k) => ({
      frame: Math.max(1, Math.min(maxTotalFrames, Math.round(k.frame + deltaFrames))),
      position: [...k.position] as [number, number, number],
      rotation: [...k.rotation] as [number, number, number],
      scale: [...k.scale] as [number, number, number],
    }))
    .sort((a, b) => a.frame - b.frame);
}

export function exportAnimationClipDocument(
  objects: SceneObjectData[],
  selectedId: string | null,
  timeline: TimelineState
): AnimationClipDocument {
  const selected = selectedId ? objects.find((o) => o.id === selectedId) : undefined;
  const targets =
    selected && selected.keyframes && selected.keyframes.length > 0
      ? [selected]
      : objects.filter((o) => o.keyframes && o.keyframes.length > 0);

  return {
    version: 1,
    type: 'blender-web-animation',
    name:
      targets.length === 1
        ? `${targets[0].name} Animation`
        : `Scene Animation (${targets.length} tracks)`,
    fps: timeline.fps,
    totalFrames: timeline.totalFrames,
    easing: timeline.easing ?? 'smooth',
    tracks: targets.map((o) => ({
      objectName: o.name,
      keyframes: (o.keyframes ?? []).map((k) => ({
        frame: k.frame,
        position: [...k.position],
        rotation: [...k.rotation],
        scale: [...k.scale],
      })),
    })),
  };
}

function sanitizeTuple(val: unknown, fallback: [number, number, number]): [number, number, number] {
  if (!Array.isArray(val) || val.length < 3) return fallback;
  const a = Number(val[0]);
  const b = Number(val[1]);
  const c = Number(val[2]);
  if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c)) return fallback;
  return [a, b, c];
}

function sanitizeKeyframes(list: unknown): KeyframeData[] {
  if (!Array.isArray(list)) return [];
  const clean: KeyframeData[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const frame = Math.max(1, Math.min(2400, Math.round(Number(obj.frame ?? 1))));
    if (!Number.isFinite(frame)) continue;
    clean.push({
      frame,
      position: sanitizeTuple(obj.position, [0, 0, 0]),
      rotation: sanitizeTuple(obj.rotation, [0, 0, 0]),
      scale: sanitizeTuple(obj.scale, [1, 1, 1]),
    });
  }
  return clean.sort((a, b) => a.frame - b.frame);
}

export function parseAnimationClipDocument(jsonText: string): AnimationClipDocument {
  const parsed = JSON.parse(jsonText) as unknown;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Animation file must be a JSON object or keyframe array.');
  }

  // Case 1: Plain array of KeyframeData
  if (Array.isArray(parsed)) {
    const keyframes = sanitizeKeyframes(parsed);
    if (keyframes.length === 0) throw new Error('No valid keyframes found in animation array.');
    const maxF = Math.max(120, ...keyframes.map((k) => k.frame));
    return {
      version: 1,
      type: 'blender-web-animation',
      name: 'Imported Keyframes',
      fps: 24,
      totalFrames: maxF,
      easing: 'smooth',
      tracks: [{ objectName: 'Selected Object', keyframes }],
    };
  }

  const record = parsed as Record<string, unknown>;

  // Case 2: .bwa.json AnimationClipDocument
  if (Array.isArray(record.tracks)) {
    const tracks = record.tracks
      .map((t) => {
        if (!t || typeof t !== 'object') return null;
        const tr = t as Record<string, unknown>;
        const keyframes = sanitizeKeyframes(tr.keyframes);
        if (keyframes.length === 0) return null;
        return {
          objectName: typeof tr.objectName === 'string' ? tr.objectName : 'Track',
          keyframes,
        };
      })
      .filter((t): t is { objectName: string; keyframes: KeyframeData[] } => t !== null);

    if (tracks.length === 0) {
      throw new Error('Animation clip contains no valid keyframe tracks.');
    }
    const easingRaw = record.easing;
    const easing: AnimationEasing =
      easingRaw === 'linear' || easingRaw === 'bounce' || easingRaw === 'smooth'
        ? easingRaw
        : 'smooth';
    return {
      version: 1,
      type: 'blender-web-animation',
      name: typeof record.name === 'string' ? record.name : 'Imported Clip',
      fps: Math.max(6, Math.min(60, Math.round(Number(record.fps ?? 24)) || 24)),
      totalFrames: Math.max(12, Math.min(2400, Math.round(Number(record.totalFrames ?? 120)) || 120)),
      easing,
      tracks,
    };
  }

  // Case 3: .bws.json full project file with animated objects
  if (Array.isArray(record.objects)) {
    const tracks = record.objects
      .map((o) => {
        if (!o || typeof o !== 'object') return null;
        const obj = o as Record<string, unknown>;
        const keyframes = sanitizeKeyframes(obj.keyframes);
        if (keyframes.length === 0) return null;
        return {
          objectName: typeof obj.name === 'string' ? obj.name : 'Object',
          keyframes,
        };
      })
      .filter((t): t is { objectName: string; keyframes: KeyframeData[] } => t !== null);

    if (tracks.length === 0) {
      throw new Error('Project file has no animated keyframe tracks.');
    }
    return {
      version: 1,
      type: 'blender-web-animation',
      name: 'Project Animations',
      fps: 24,
      totalFrames: 120,
      easing: 'smooth',
      tracks,
    };
  }

  throw new Error('Unrecognized animation JSON format. Use a .bwa.json or .bws.json file.');
}
