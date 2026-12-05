use crate::types::{BoundingBox, MeshData, MeshPrimitiveType, ModifierConfig};
use glam::{Mat4, Quat, Vec3};
use std::f32::consts::{PI, TAU};

impl MeshData {
    pub fn compute_vertex_normals(&mut self) {
        self.normals.clear();
        self.normals.resize(self.positions.len(), Vec3::ZERO);

        if self.indices.len() >= 3 {
            for tri in self.indices.chunks_exact(3) {
                let (i0, i1, i2) = (tri[0] as usize, tri[1] as usize, tri[2] as usize);
                if i0 < self.positions.len()
                    && i1 < self.positions.len()
                    && i2 < self.positions.len()
                {
                    let e1 = self.positions[i1] - self.positions[i0];
                    let e2 = self.positions[i2] - self.positions[i0];
                    let face_n = e1.cross(e2);
                    self.normals[i0] += face_n;
                    self.normals[i1] += face_n;
                    self.normals[i2] += face_n;
                }
            }
        } else {
            for tri in self.positions.chunks_exact(3).enumerate() {
                let base = tri.0 * 3;
                let e1 = tri.1[1] - tri.1[0];
                let e2 = tri.1[2] - tri.1[0];
                let face_n = e1.cross(e2);
                self.normals[base] += face_n;
                self.normals[base + 1] += face_n;
                self.normals[base + 2] += face_n;
            }
        }

        for n in &mut self.normals {
            let len = n.length();
            *n = if len > 1e-6 { *n / len } else { Vec3::Y };
        }
    }

    pub fn bounding_box(&self) -> BoundingBox {
        let mut min = Vec3::splat(f32::INFINITY);
        let mut max = Vec3::splat(f32::NEG_INFINITY);
        for &p in &self.positions {
            min = min.min(p);
            max = max.max(p);
        }
        if !min.is_finite() {
            return BoundingBox {
                min: Vec3::ZERO,
                max: Vec3::ZERO,
            };
        }
        BoundingBox { min, max }
    }

    pub fn ground_to_local_floor(&mut self) {
        let bb = self.bounding_box();
        if bb.min.y.is_finite() {
            let dy = -bb.min.y;
            for p in &mut self.positions {
                p.y += dy;
            }
        }
    }

    pub fn transform(&mut self, mat: Mat4) {
        let normal_mat = glam::Mat3::from_mat4(mat).inverse().transpose();
        for p in &mut self.positions {
            *p = mat.transform_point3(*p);
        }
        for n in &mut self.normals {
            *n = (normal_mat * *n).normalize_or_zero();
        }
    }

    pub fn append(&mut self, other: &MeshData) {
        let offset = self.positions.len() as u32;
        self.positions.extend_from_slice(&other.positions);
        self.normals.extend_from_slice(&other.normals);
        self.indices
            .extend(other.indices.iter().map(|&idx| idx + offset));
    }

    pub fn to_flat_positions(&self) -> Vec<f32> {
        let mut out = Vec::with_capacity(self.positions.len() * 3);
        for p in &self.positions {
            out.push(p.x);
            out.push(p.y);
            out.push(p.z);
        }
        out
    }

    pub fn apply_flat_positions(&mut self, flat: &[f32]) -> bool {
        if flat.len() != self.positions.len() * 3 {
            return false;
        }
        for (idx, chunk) in flat.chunks_exact(3).enumerate() {
            self.positions[idx] = Vec3::new(chunk[0], chunk[1], chunk[2]);
        }
        self.compute_vertex_normals();
        true
    }
}

pub fn build_primitive_mesh(primitive: MeshPrimitiveType, modifiers: &ModifierConfig) -> MeshData {
    let subdiv = modifiers.subdivision.min(2) as usize;
    let segs = 16 + subdiv * 16;

    let mut mesh = match primitive {
        MeshPrimitiveType::Cube => build_box_mesh(1.4, 1 + subdiv * 4),
        MeshPrimitiveType::UvSphere | MeshPrimitiveType::Suzanne => {
            build_sphere_mesh(0.85, segs, (segs * 3 / 4).max(12))
        }
        MeshPrimitiveType::IcoSphere => build_sphere_mesh(0.85, 12 + subdiv * 12, 8 + subdiv * 8),
        MeshPrimitiveType::Cylinder | MeshPrimitiveType::Turntable => {
            build_cylinder_mesh(0.7, 0.7, 1.5, segs)
        }
        MeshPrimitiveType::Cone => build_cylinder_mesh(0.0, 0.8, 1.6, segs),
        MeshPrimitiveType::Torus | MeshPrimitiveType::TorusKnot => {
            build_torus_mesh(0.75, 0.28, 14 + subdiv * 10, segs)
        }
        MeshPrimitiveType::Capsule => build_capsule_mesh(0.45, 0.85, 6 + subdiv * 4, segs),
        MeshPrimitiveType::Gem => build_gem_mesh(0.85),
        MeshPrimitiveType::Plane => build_plane_mesh(2.2, 1 + subdiv * 6),
        MeshPrimitiveType::PointLight
        | MeshPrimitiveType::SpotLight
        | MeshPrimitiveType::Imported => build_box_mesh(0.5, 1),
    };

    mesh.compute_vertex_normals();
    mesh
}

pub fn build_box_mesh(size: f32, segs: usize) -> MeshData {
    let mut positions = Vec::new();
    let mut indices = Vec::new();
    let half = size * 0.5;
    let s = segs.max(1);

    let faces: [(Vec3, Vec3, Vec3); 6] = [
        (Vec3::Z, Vec3::X, Vec3::Y),
        (-Vec3::Z, -Vec3::X, Vec3::Y),
        (Vec3::X, -Vec3::Z, Vec3::Y),
        (-Vec3::X, Vec3::Z, Vec3::Y),
        (Vec3::Y, Vec3::X, -Vec3::Z),
        (-Vec3::Y, Vec3::X, Vec3::Z),
    ];

    for (normal, right, up) in faces {
        let base_idx = positions.len() as u32;
        for iy in 0..=s {
            let v = iy as f32 / s as f32 - 0.5;
            for ix in 0..=s {
                let u = ix as f32 / s as f32 - 0.5;
                positions.push(normal * half + right * (u * size) + up * (v * size));
            }
        }
        let stride = (s + 1) as u32;
        for iy in 0..s as u32 {
            for ix in 0..s as u32 {
                let a = base_idx + iy * stride + ix;
                let b = a + 1;
                let c = a + stride;
                let d = c + 1;
                indices.extend_from_slice(&[a, b, d, a, d, c]);
            }
        }
    }

    let mut mesh = MeshData {
        positions,
        normals: Vec::new(),
        indices,
    };
    mesh.compute_vertex_normals();
    mesh
}

pub fn build_sphere_mesh(radius: f32, width_segs: usize, height_segs: usize) -> MeshData {
    let ws = width_segs.max(8);
    let hs = height_segs.max(6);
    let mut positions = Vec::with_capacity((ws + 1) * (hs + 1));
    let mut indices = Vec::with_capacity(ws * hs * 6);

    for iy in 0..=hs {
        let v = iy as f32 / hs as f32;
        let phi = v * PI;
        for ix in 0..=ws {
            let u = ix as f32 / ws as f32;
            let theta = u * TAU;
            let x = -radius * theta.cos() * phi.sin();
            let y = radius * phi.cos();
            let z = radius * theta.sin() * phi.sin();
            positions.push(Vec3::new(x, y, z));
        }
    }

    let stride = (ws + 1) as u32;
    for iy in 0..hs as u32 {
        for ix in 0..ws as u32 {
            let a = iy * stride + ix;
            let b = a + 1;
            let c = a + stride;
            let d = c + 1;
            indices.extend_from_slice(&[a, c, b, b, c, d]);
        }
    }

    let mut mesh = MeshData {
        positions,
        normals: Vec::new(),
        indices,
    };
    mesh.compute_vertex_normals();
    mesh
}

pub fn build_cylinder_mesh(top_r: f32, bot_r: f32, height: f32, segs: usize) -> MeshData {
    let rs = segs.max(8);
    let half_h = height * 0.5;
    let mut positions = Vec::new();
    let mut indices = Vec::new();

    for iy in 0..=1 {
        let y = if iy == 0 { half_h } else { -half_h };
        let r = if iy == 0 { top_r } else { bot_r };
        for ix in 0..=rs {
            let theta = (ix as f32 / rs as f32) * TAU;
            positions.push(Vec3::new(r * theta.sin(), y, r * theta.cos()));
        }
    }

    let stride = (rs + 1) as u32;
    for ix in 0..rs as u32 {
        let a = ix;
        let b = ix + 1;
        let c = ix + stride;
        let d = c + 1;
        indices.extend_from_slice(&[a, c, b, b, c, d]);
    }

    let mut mesh = MeshData {
        positions,
        normals: Vec::new(),
        indices,
    };
    mesh.compute_vertex_normals();
    mesh
}

pub fn build_torus_mesh(radius: f32, tube: f32, radial_segs: usize, tubular_segs: usize) -> MeshData {
    let rs = radial_segs.max(6);
    let ts = tubular_segs.max(8);
    let mut positions = Vec::with_capacity((rs + 1) * (ts + 1));
    let mut indices = Vec::with_capacity(rs * ts * 6);

    for j in 0..=rs {
        let v = (j as f32 / rs as f32) * TAU;
        for i in 0..=ts {
            let u = (i as f32 / ts as f32) * TAU;
            let x = (radius + tube * v.cos()) * u.cos();
            let y = (radius + tube * v.cos()) * u.sin();
            let z = tube * v.sin();
            positions.push(Vec3::new(x, y, z));
        }
    }

    let stride = (ts + 1) as u32;
    for j in 0..rs as u32 {
        for i in 0..ts as u32 {
            let a = j * stride + i;
            let b = a + stride;
            let c = b + 1;
            let d = a + 1;
            indices.extend_from_slice(&[a, b, d, b, c, d]);
        }
    }

    let mut mesh = MeshData {
        positions,
        normals: Vec::new(),
        indices,
    };
    mesh.compute_vertex_normals();
    mesh
}

pub fn build_plane_mesh(size: f32, segs: usize) -> MeshData {
    let s = segs.max(1);
    let mut positions = Vec::with_capacity((s + 1) * (s + 1));
    let mut indices = Vec::with_capacity(s * s * 6);

    for iz in 0..=s {
        let z = (iz as f32 / s as f32 - 0.5) * size;
        for ix in 0..=s {
            let x = (ix as f32 / s as f32 - 0.5) * size;
            positions.push(Vec3::new(x, 0.0, z));
        }
    }

    let stride = (s + 1) as u32;
    for iz in 0..s as u32 {
        for ix in 0..s as u32 {
            let a = iz * stride + ix;
            let b = a + 1;
            let c = a + stride;
            let d = c + 1;
            indices.extend_from_slice(&[a, c, b, b, c, d]);
        }
    }

    let mut mesh = MeshData {
        positions,
        normals: Vec::new(),
        indices,
    };
    mesh.compute_vertex_normals();
    mesh
}

pub fn build_capsule_mesh(
    radius: f32,
    length: f32,
    cap_segs: usize,
    radial_segs: usize,
) -> MeshData {
    let rs = radial_segs.max(8);
    let cs = cap_segs.max(4);
    let half_len = length * 0.5;
    let total_rings = cs * 2 + 1;
    let mut positions = Vec::with_capacity((total_rings + 1) * (rs + 1));
    let mut indices = Vec::with_capacity(total_rings * rs * 6);

    for r in 0..=total_rings {
        let (y, ring_r) = if r <= cs {
            let t = r as f32 / cs as f32;
            let phi = t * (PI * 0.5);
            (half_len + radius * phi.cos(), radius * phi.sin())
        } else {
            let t = (r - cs - 1) as f32 / cs as f32;
            let phi = (PI * 0.5) + t * (PI * 0.5);
            (-half_len + radius * phi.cos(), radius * phi.sin())
        };

        for ix in 0..=rs {
            let theta = (ix as f32 / rs as f32) * TAU;
            positions.push(Vec3::new(ring_r * theta.cos(), y, ring_r * theta.sin()));
        }
    }

    let stride = (rs + 1) as u32;
    for r in 0..total_rings as u32 {
        for ix in 0..rs as u32 {
            let a = r * stride + ix;
            let b = a + 1;
            let c = a + stride;
            let d = c + 1;
            indices.extend_from_slice(&[a, b, d, a, d, c]);
        }
    }

    let mut mesh = MeshData {
        positions,
        normals: Vec::new(),
        indices,
    };
    mesh.compute_vertex_normals();
    mesh
}

pub fn build_gem_mesh(radius: f32) -> MeshData {
    let positions = vec![
        Vec3::new(0.0, radius, 0.0),
        Vec3::new(radius, 0.0, 0.0),
        Vec3::new(0.0, 0.0, radius),
        Vec3::new(-radius, 0.0, 0.0),
        Vec3::new(0.0, 0.0, -radius),
        Vec3::new(0.0, -radius, 0.0),
    ];
    let indices = vec![
        0, 2, 1, 0, 1, 4, 0, 4, 3, 0, 3, 2,
        5, 1, 2, 5, 4, 1, 5, 3, 4, 5, 2, 3,
    ];
    let mut mesh = MeshData {
        positions,
        normals: Vec::new(),
        indices,
    };
    mesh.compute_vertex_normals();
    mesh
}

pub fn object_model_matrix(position: [f32; 3], rotation_deg: [f32; 3], scale: [f32; 3]) -> Mat4 {
    let rot = Quat::from_euler(
        glam::EulerRot::XYZ,
        rotation_deg[0].to_radians(),
        rotation_deg[1].to_radians(),
        rotation_deg[2].to_radians(),
    );
    Mat4::from_scale_rotation_translation(Vec3::from(scale), rot, Vec3::from(position))
}

pub fn export_obj(meshes: &[(&str, &MeshData)]) -> String {
    let mut out = String::from("# Blender Mobile Rust Engine OBJ Export\n");
    let mut vert_offset = 1usize;

    for (name, mesh) in meshes {
        out.push_str(&format!("o {}\n", name.replace(' ', "_")));
        for p in &mesh.positions {
            out.push_str(&format!("v {:.6} {:.6} {:.6}\n", p.x, p.y, p.z));
        }
        for n in &mesh.normals {
            out.push_str(&format!("vn {:.6} {:.6} {:.6}\n", n.x, n.y, n.z));
        }
        for tri in mesh.indices.chunks_exact(3) {
            let i0 = tri[0] as usize + vert_offset;
            let i1 = tri[1] as usize + vert_offset;
            let i2 = tri[2] as usize + vert_offset;
            out.push_str(&format!("f {}//{} {}//{} {}//{}\n", i0, i0, i1, i1, i2, i2));
        }
        vert_offset += mesh.positions.len();
    }

    out
}

pub fn export_binary_stl(meshes: &[&MeshData]) -> Vec<u8> {
    let total_tris: u32 = meshes
        .iter()
        .map(|m| (m.indices.len() / 3) as u32)
        .sum();
    let mut bytes = Vec::with_capacity(84 + total_tris as usize * 50);

    // 80-byte STL header + 4-byte triangle count
    let mut header = [0u8; 80];
    let title = b"Blender Mobile Rust Binary STL";
    header[..title.len()].copy_from_slice(title);
    bytes.extend_from_slice(&header);
    bytes.extend_from_slice(&total_tris.to_le_bytes());

    for mesh in meshes {
        for tri in mesh.indices.chunks_exact(3) {
            let p0 = mesh.positions[tri[0] as usize];
            let p1 = mesh.positions[tri[1] as usize];
            let p2 = mesh.positions[tri[2] as usize];
            let fn_vec = (p1 - p0).cross(p2 - p0).normalize_or_zero();

            for v in [fn_vec, p0, p1, p2] {
                bytes.extend_from_slice(&v.x.to_le_bytes());
                bytes.extend_from_slice(&v.y.to_le_bytes());
                bytes.extend_from_slice(&v.z.to_le_bytes());
            }
            bytes.extend_from_slice(&0u16.to_le_bytes());
        }
    }

    bytes
}
