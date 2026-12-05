use crate::types::{AnimationEasing, KeyframeData};

fn lerp(a: f32, b: f32, t: f32) -> f32 {
    a + (b - a) * t
}

pub fn ease_progress(t: f32, easing: AnimationEasing) -> f32 {
    let c = t.clamp(0.0, 1.0);
    match easing {
        AnimationEasing::Linear => c,
        AnimationEasing::Smooth => c * c * (3.0 - 2.0 * c),
        AnimationEasing::Bounce => {
            let n1 = 7.5625;
            let d1 = 2.75;
            if c < 1.0 / d1 {
                n1 * c * c
            } else if c < 2.0 / d1 {
                let u = c - 1.5 / d1;
                n1 * u * u + 0.75
            } else if c < 2.5 / d1 {
                let u = c - 2.25 / d1;
                n1 * u * u + 0.9375
            } else {
                let u = c - 2.625 / d1;
                n1 * u * u + 0.984375
            }
        }
    }
}

pub struct EvaluatedTransform {
    pub position: [f32; 3],
    pub rotation: [f32; 3],
    pub scale: [f32; 3],
}

pub fn evaluate_keyframes_at_frame(
    keyframes: &[KeyframeData],
    frame: f32,
    easing: AnimationEasing,
) -> Option<EvaluatedTransform> {
    if keyframes.is_empty() {
        return None;
    }

    let mut sorted = keyframes.to_vec();
    sorted.sort_by(|a, b| a.frame.total_cmp(&b.frame));

    if frame <= sorted[0].frame {
        return Some(EvaluatedTransform {
            position: sorted[0].position,
            rotation: sorted[0].rotation,
            scale: sorted[0].scale,
        });
    }

    let last = &sorted[sorted.len() - 1];
    if frame >= last.frame {
        return Some(EvaluatedTransform {
            position: last.position,
            rotation: last.rotation,
            scale: last.scale,
        });
    }

    for pair in sorted.windows(2) {
        let k0 = &pair[0];
        let k1 = &pair[1];
        if frame >= k0.frame && frame <= k1.frame {
            let span = (k1.frame - k0.frame).max(1.0);
            let t = ease_progress((frame - k0.frame) / span, easing);
            return Some(EvaluatedTransform {
                position: [
                    lerp(k0.position[0], k1.position[0], t),
                    lerp(k0.position[1], k1.position[1], t),
                    lerp(k0.position[2], k1.position[2], t),
                ],
                rotation: [
                    lerp(k0.rotation[0], k1.rotation[0], t),
                    lerp(k0.rotation[1], k1.rotation[1], t),
                    lerp(k0.rotation[2], k1.rotation[2], t),
                ],
                scale: [
                    lerp(k0.scale[0], k1.scale[0], t),
                    lerp(k0.scale[1], k1.scale[1], t),
                    lerp(k0.scale[2], k1.scale[2], t),
                ],
            });
        }
    }

    None
}
