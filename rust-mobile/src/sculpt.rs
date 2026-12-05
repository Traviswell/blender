use crate::types::{MeshData, SculptBrush, SculptSettings};
use glam::{Mat3, Mat4, Vec3};
use std::f32::consts::FRAC_PI_2;

pub fn apply_sculpt_stroke(
    mesh: &mut MeshData,
    model_matrix: Mat4,
    world_hit_point: Vec3,
    world_hit_normal: Vec3,
    settings: &SculptSettings,
) -> bool {
    if mesh.positions.is_empty() {
        return false;
    }

    let inv_mat = model_matrix.inverse();
    let local_hit = inv_mat.transform_point3(world_hit_point);
    let normal_mat = Mat3::from_mat4(inv_mat).inverse().transpose();
    let local_normal = (normal_mat * world_hit_normal).normalize_or_zero();

    let mut changed = apply_local_stroke(mesh, local_hit, local_normal, model_matrix, settings);

    if settings.symmetry_x {
        let mirrored_local_hit = Vec3::new(-local_hit.x, local_hit.y, local_hit.z);
        let mirrored_local_normal = Vec3::new(-local_normal.x, local_normal.y, local_normal.z);
        if mirrored_local_hit.distance_squared(local_hit) > 1e-4 {
            if apply_local_stroke(
                mesh,
                mirrored_local_hit,
                mirrored_local_normal,
                model_matrix,
                settings,
            ) {
                changed = true;
            }
        }
    }

    if changed {
        mesh.compute_vertex_normals();
    }
    changed
}

fn apply_local_stroke(
    mesh: &mut MeshData,
    local_hit: Vec3,
    local_normal: Vec3,
    model_matrix: Mat4,
    settings: &SculptSettings,
) -> bool {
    let sx = model_matrix.x_axis.truncate().length();
    let sy = model_matrix.y_axis.truncate().length();
    let sz = model_matrix.z_axis.truncate().length();
    let avg_scale = ((sx + sy + sz) / 3.0).max(0.05);

    let local_radius = settings.radius / avg_scale;
    let radius_sq = local_radius * local_radius;
    let sign = if settings.invert { -1.0 } else { 1.0 };
    let step_strength = (settings.strength * 0.14 * sign) / avg_scale;

    let mut affected: Vec<(usize, f32)> = Vec::new();
    for (idx, &pos) in mesh.positions.iter().enumerate() {
        let dist_sq = pos.distance_squared(local_hit);
        if dist_sq < radius_sq {
            let t = dist_sq.sqrt() / local_radius;
            let f = (t * FRAC_PI_2).cos();
            affected.push((idx, f * f));
        }
    }

    if affected.is_empty() {
        return false;
    }

    match settings.brush {
        SculptBrush::Smooth => {
            let mut centroid = Vec3::ZERO;
            for &(idx, _) in &affected {
                centroid += mesh.positions[idx];
            }
            centroid /= affected.len() as f32;
            let smooth_amt = (settings.strength * 0.85).min(0.45);
            for &(idx, falloff) in &affected {
                let w = falloff * smooth_amt;
                mesh.positions[idx] = mesh.positions[idx].lerp(centroid, w);
            }
        }
        SculptBrush::Flatten => {
            let plane_mix = (settings.strength * 1.15).min(0.75);
            for &(idx, falloff) in &affected {
                let w = falloff * plane_mix;
                let v = mesh.positions[idx];
                let plane_dist = (v - local_hit).dot(local_normal);
                mesh.positions[idx] = v - local_normal * (plane_dist * w);
            }
        }
        SculptBrush::Draw => {
            for &(idx, falloff) in &affected {
                mesh.positions[idx] += local_normal * (step_strength * falloff);
            }
        }
        SculptBrush::Inflate => {
            for &(idx, falloff) in &affected {
                let vn = mesh.normals.get(idx).copied().unwrap_or(local_normal);
                mesh.positions[idx] += vn.normalize_or_zero() * (step_strength * falloff);
            }
        }
        SculptBrush::Pinch => {
            for &(idx, falloff) in &affected {
                let dir = local_hit - mesh.positions[idx];
                let factor = (settings.strength * 0.5 * falloff).min(0.45) * sign;
                mesh.positions[idx] += dir * factor;
            }
        }
        SculptBrush::Crease => {
            for &(idx, falloff) in &affected {
                let dir = local_hit - mesh.positions[idx];
                let pinch_factor = (settings.strength * 0.45 * falloff).min(0.4);
                mesh.positions[idx] += dir * pinch_factor;
                mesh.positions[idx] -= local_normal * (step_strength * 1.15 * falloff);
            }
        }
    }

    true
}
