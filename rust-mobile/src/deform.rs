use crate::types::{MeshData, MeshPrimitiveType, ModifierConfig};
use glam::{Mat4, Vec3};
use std::f32::consts::TAU;

pub fn apply_deforms(mesh: &mut MeshData, modifiers: &ModifierConfig) {
    let has_twist = modifiers.twist.abs() >= 0.001;
    let has_taper = modifiers.taper.abs() >= 0.001;
    let has_bend = modifiers.bend.abs() >= 0.001;
    if !has_twist && !has_taper && !has_bend {
        return;
    }

    for p in &mut mesh.positions {
        let mut x = p.x;
        let mut y = p.y;
        let mut z = p.z;

        if has_taper {
            let factor = (1.0 + y * modifiers.taper).max(0.15);
            x *= factor;
            z *= factor;
        }

        if has_twist {
            let angle = y * modifiers.twist;
            let (sin, cos) = angle.sin_cos();
            let nx = x * cos - z * sin;
            let nz = x * sin + z * cos;
            x = nx;
            z = nz;
        }

        if has_bend {
            let angle = y * modifiers.bend;
            let (sin, cos) = angle.sin_cos();
            let nx = x * cos - y * sin * 0.45;
            let ny = x * sin * 0.45 + y * cos;
            x = nx;
            y = ny;
        }

        *p = Vec3::new(x, y, z);
    }

    mesh.compute_vertex_normals();
}

pub fn build_modified_mesh(
    primitive: MeshPrimitiveType,
    base_unit: &MeshData,
    modifiers: &ModifierConfig,
) -> MeshData {
    let is_light = matches!(
        primitive,
        MeshPrimitiveType::PointLight | MeshPrimitiveType::SpotLight
    );
    let count = if is_light {
        1
    } else {
        modifiers.array_count.clamp(1, 5)
    };

    let mut combined = MeshData {
        positions: Vec::new(),
        normals: Vec::new(),
        indices: Vec::new(),
    };

    for i in 0..count {
        let mut unit = base_unit.clone();
        apply_deforms(&mut unit, modifiers);

        let unit_pos = if modifiers.array_radial && count > 1 {
            let angle = (i as f32 / count as f32) * TAU;
            let r = modifiers.array_offset;
            let tx = angle.cos() * r;
            let tz = angle.sin() * r;
            unit.transform(Mat4::from_rotation_y(-angle));
            Vec3::new(tx, 0.0, tz)
        } else {
            let offset_x = (i as f32 - (count as f32 - 1.0) * 0.5) * modifiers.array_offset;
            Vec3::new(offset_x, 0.0, 0.0)
        };

        unit.transform(Mat4::from_translation(unit_pos));
        combined.append(&unit);

        if modifiers.mirror_x && !is_light && !modifiers.array_radial {
            let mut mirrored = base_unit.clone();
            apply_deforms(&mut mirrored, modifiers);
            let mx = -unit_pos.x + if count == 1 { 1.8 } else { 0.0 };
            mirrored.transform(Mat4::from_scale_rotation_translation(
                Vec3::new(-1.0, 1.0, 1.0),
                glam::Quat::IDENTITY,
                Vec3::new(mx, 0.0, 0.0),
            ));
            combined.append(&mirrored);
        }
    }

    if !matches!(primitive, MeshPrimitiveType::Plane) && !is_light {
        combined.ground_to_local_floor();
    }

    combined
}
