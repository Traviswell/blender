use crate::types::{EditOperation, MeshData};
use glam::{Mat4, Vec3};

#[derive(Debug, Clone)]
pub struct VertexSelection {
    pub vertex_indices: Vec<usize>,
}

pub fn find_welded_vertices_at_point(
    mesh: &MeshData,
    model_matrix: Mat4,
    world_point: Vec3,
    threshold: f32,
) -> Option<VertexSelection> {
    let mut best_dist = f32::INFINITY;
    let mut best_local = Vec3::ZERO;
    let mut found = false;

    for &local_pos in &mesh.positions {
        let wp = model_matrix.transform_point3(local_pos);
        let d = wp.distance(world_point);
        if d < best_dist && d <= threshold {
            best_dist = d;
            best_local = local_pos;
            found = true;
        }
    }

    if !found {
        return None;
    }

    let vertex_indices: Vec<usize> = mesh
        .positions
        .iter()
        .enumerate()
        .filter_map(|(idx, &p)| {
            if p.distance(best_local) < 0.002 {
                Some(idx)
            } else {
                None
            }
        })
        .collect();

    Some(VertexSelection { vertex_indices })
}

pub fn translate_selected_vertices(
    mesh: &mut MeshData,
    selection: &VertexSelection,
    model_matrix: Mat4,
    world_delta: Vec3,
    proportional_radius: f32,
) {
    if selection.vertex_indices.is_empty() {
        return;
    }
    let sx = model_matrix.x_axis.truncate().length().max(0.01);
    let sy = model_matrix.y_axis.truncate().length().max(0.01);
    let sz = model_matrix.z_axis.truncate().length().max(0.01);
    let local_delta = Vec3::new(world_delta.x / sx, world_delta.y / sy, world_delta.z / sz);

    if proportional_radius > 0.01 {
        let anchor = mesh.positions[selection.vertex_indices[0]];
        let avg_scale = ((sx + sy + sz) / 3.0).max(0.05);
        let local_rad = proportional_radius / avg_scale;
        let rad_sq = local_rad * local_rad;

        for p in &mut mesh.positions {
            let d_sq = p.distance_squared(anchor);
            if d_sq < rad_sq {
                let t = d_sq.sqrt() / local_rad;
                let f = (t * std::f32::consts::FRAC_PI_2).cos();
                let w = f * f;
                *p += local_delta * w;
            }
        }
    } else {
        for &vi in &selection.vertex_indices {
            if vi < mesh.positions.len() {
                mesh.positions[vi] += local_delta;
            }
        }
    }
    mesh.compute_vertex_normals();
}

pub fn apply_mesh_edit_operation(
    mesh: &mut MeshData,
    op: EditOperation,
    amount: f32,
    selection: Option<&VertexSelection>,
) {
    if mesh.positions.is_empty() {
        return;
    }
    if mesh.normals.len() != mesh.positions.len() {
        mesh.compute_vertex_normals();
    }

    let targets: Vec<usize> = match selection {
        Some(sel) if !sel.vertex_indices.is_empty() => sel.vertex_indices.clone(),
        _ => (0..mesh.positions.len()).collect(),
    };

    match op {
        EditOperation::ExtrudeNormal => {
            if selection.is_some() {
                let mut avg_n = Vec3::ZERO;
                for &vi in &targets {
                    avg_n += mesh.normals[vi];
                }
                let dir = avg_n.normalize_or_zero();
                for &vi in &targets {
                    mesh.positions[vi] += dir * amount;
                }
            } else {
                for &vi in &targets {
                    mesh.positions[vi] += mesh.normals[vi] * amount;
                }
            }
        }
        EditOperation::Noise => {
            for &vi in &targets {
                let p = mesh.positions[vi];
                let n = (p.x * 7.1 + p.y * 5.3 + p.z * 9.7).sin() * amount;
                mesh.positions[vi] += mesh.normals[vi] * n;
            }
        }
        EditOperation::Spherize => {
            let mix = amount.abs().min(1.0);
            for &vi in &targets {
                let p = mesh.positions[vi];
                if p.length() > 0.001 {
                    let target = p.normalize() * 0.85;
                    mesh.positions[vi] = p.lerp(target, mix);
                }
            }
        }
        EditOperation::SnapGrid => {
            let step = amount.max(0.05);
            for &vi in &targets {
                let p = mesh.positions[vi];
                mesh.positions[vi] = Vec3::new(
                    (p.x / step).round() * step,
                    (p.y / step).round() * step,
                    (p.z / step).round() * step,
                );
            }
        }
        EditOperation::SmoothMesh => {
            let mut adj: Vec<Vec<usize>> = vec![Vec::new(); mesh.positions.len()];
            if mesh.indices.len() >= 3 {
                for tri in mesh.indices.chunks_exact(3) {
                    let (a, b, c) = (tri[0] as usize, tri[1] as usize, tri[2] as usize);
                    if a < adj.len() && b < adj.len() && c < adj.len() {
                        adj[a].push(b);
                        adj[a].push(c);
                        adj[b].push(a);
                        adj[b].push(c);
                        adj[c].push(a);
                        adj[c].push(b);
                    }
                }
            }
            let mix = amount.clamp(0.05, 0.85);
            let snapshot = mesh.positions.clone();
            for &vi in &targets {
                let neighbors = &adj[vi];
                if neighbors.is_empty() {
                    continue;
                }
                let mut sum = Vec3::ZERO;
                for &ni in neighbors {
                    sum += snapshot[ni];
                }
                let avg = sum / (neighbors.len() as f32);
                mesh.positions[vi] = snapshot[vi].lerp(avg, mix);
            }
        }
    }

    mesh.compute_vertex_normals();
}
