import { AnimationEasing, KeyframeData } from '../types/scene';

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
