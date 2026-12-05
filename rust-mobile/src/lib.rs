pub mod animation;
pub mod deform;
pub mod edit;
pub mod mesh;
pub mod sculpt;
pub mod types;

#[cfg(feature = "android")]
pub mod android_jni;
#[cfg(feature = "wasm")]
pub mod wasm;

use crate::animation::evaluate_keyframes_at_frame;
use crate::deform::build_modified_mesh;
use crate::edit::{
    apply_mesh_edit_operation, find_welded_vertices_at_point, translate_selected_vertices,
    VertexSelection,
};
use crate::mesh::{build_primitive_mesh, export_binary_stl, export_obj, object_model_matrix};
use crate::sculpt::apply_sculpt_stroke;
use crate::types::{
    AnimationEasing, EditOperation, MeshData, MeshPrimitiveType, ProjectDocument, SceneObjectData,
    SculptSettings, TimelineState,
};
use glam::Vec3;
use std::collections::{BTreeMap, HashMap};

const MAX_HISTORY: usize = 25;

pub struct MobileStudioEngine {
    pub objects: Vec<SceneObjectData>,
    pub timeline: TimelineState,
    mesh_cache: HashMap<String, MeshData>,
    past: Vec<Vec<SceneObjectData>>,
    future: Vec<Vec<SceneObjectData>>,
}

impl Default for MobileStudioEngine {
    fn default() -> Self {
        Self::new()
    }
}

impl MobileStudioEngine {
    pub fn new() -> Self {
        Self {
            objects: Vec::new(),
            timeline: TimelineState {
                playing: false,
                current_frame: 1,
                total_frames: 120,
                fps: 24,
                loop_playback: true,
                easing: AnimationEasing::Smooth,
            },
            mesh_cache: HashMap::new(),
            past: Vec::new(),
            future: Vec::new(),
        }
    }

    fn push_history(&mut self) {
        if self.past.len() >= MAX_HISTORY {
            self.past.remove(0);
        }
        self.past.push(self.objects.clone());
        self.future.clear();
    }

    pub fn undo(&mut self) -> bool {
        if let Some(prev) = self.past.pop() {
            self.future.insert(0, self.objects.clone());
            self.objects = prev;
            self.rebuild_all_meshes();
            true
        } else {
            false
        }
    }

    pub fn redo(&mut self) -> bool {
        if !self.future.is_empty() {
            let next = self.future.remove(0);
            self.past.push(self.objects.clone());
            self.objects = next;
            self.rebuild_all_meshes();
            true
        } else {
            false
        }
    }

    pub fn load_project_json(&mut self, json: &str) -> Result<(), String> {
        let doc: ProjectDocument =
            serde_json::from_str(json).map_err(|e| format!("Failed to parse project JSON: {e}"))?;
        self.push_history();
        self.objects = doc.objects;
        if let Some(tl) = doc.timeline {
            self.timeline = tl;
        }
        self.rebuild_all_meshes();
        Ok(())
    }

    pub fn export_project_json(&self) -> Result<String, String> {
        let doc = ProjectDocument {
            version: 1,
            app: "Blender Mobile Rust".to_string(),
            objects: self.objects.clone(),
            timeline: Some(self.timeline.clone()),
        };
        serde_json::to_string_pretty(&doc).map_err(|e| format!("Serialize error: {e}"))
    }

    pub fn rebuild_all_meshes(&mut self) {
        self.mesh_cache.clear();
        for obj in &self.objects {
            let base = build_primitive_mesh(obj.primitive, &obj.modifiers);
            let mut built = build_modified_mesh(obj.primitive, &base, &obj.modifiers);
            if let Some(sculpt_map) = &obj.sculpt_positions {
                if let Some(flat) = sculpt_map.get(&0) {
                    built.apply_flat_positions(flat);
                }
            }
            self.mesh_cache.insert(obj.id.clone(), built);
        }
    }

    pub fn sculpt_object(
        &mut self,
        object_id: &str,
        world_hit_point: Vec3,
        world_hit_normal: Vec3,
        settings: &SculptSettings,
    ) -> bool {
        let Some(obj_idx) = self.objects.iter().position(|o| o.id == object_id) else {
            return false;
        };
        let obj = &self.objects[obj_idx];
        let model = object_model_matrix(obj.position, obj.rotation, obj.scale);

        let Some(mesh) = self.mesh_cache.get_mut(object_id) else {
            return false;
        };

        let changed = apply_sculpt_stroke(mesh, model, world_hit_point, world_hit_normal, settings);
        if changed {
            let flat = mesh.to_flat_positions();
            self.push_history();
            let mut map = BTreeMap::new();
            map.insert(0, flat);
            self.objects[obj_idx].sculpt_positions = Some(map);
        }
        changed
    }

    pub fn run_edit_operation(
        &mut self,
        object_id: &str,
        op: EditOperation,
        amount: f32,
    ) -> bool {
        let Some(obj_idx) = self.objects.iter().position(|o| o.id == object_id) else {
            return false;
        };
        let Some(mesh) = self.mesh_cache.get_mut(object_id) else {
            return false;
        };

        self.push_history();
        apply_mesh_edit_operation(mesh, op, amount, None::<&VertexSelection>);
        let flat = mesh.to_flat_positions();
        let mut map = BTreeMap::new();
        map.insert(0, flat);
        self.objects[obj_idx].sculpt_positions = Some(map);
        true
    }

    pub fn translate_vertices_at_point(
        &mut self,
        object_id: &str,
        world_point: Vec3,
        world_delta: Vec3,
        proportional_radius: f32,
    ) -> bool {
        let Some(obj_idx) = self.objects.iter().position(|o| o.id == object_id) else {
            return false;
        };
        let obj = &self.objects[obj_idx];
        let model = object_model_matrix(obj.position, obj.rotation, obj.scale);

        let Some(mesh) = self.mesh_cache.get_mut(object_id) else {
            return false;
        };
        let Some(sel) = find_welded_vertices_at_point(mesh, model, world_point, 0.35) else {
            return false;
        };

        self.push_history();
        translate_selected_vertices(mesh, &sel, model, world_delta, proportional_radius);
        let flat = mesh.to_flat_positions();
        let mut map = BTreeMap::new();
        map.insert(0, flat);
        self.objects[obj_idx].sculpt_positions = Some(map);
        true
    }

    pub fn step_timeline(&mut self, dt_seconds: f32) {
        if !self.timeline.playing {
            return;
        }
        let next = self.timeline.current_frame as f32 + dt_seconds * self.timeline.fps as f32;
        if next >= self.timeline.total_frames as f32 {
            if self.timeline.loop_playback {
                self.timeline.current_frame = 1;
            } else {
                self.timeline.current_frame = self.timeline.total_frames;
                self.timeline.playing = false;
            }
        } else {
            self.timeline.current_frame = next.round().max(1.0) as u32;
        }

        let frame = self.timeline.current_frame as f32;
        let easing = self.timeline.easing;
        for obj in &mut self.objects {
            if let Some(kfs) = &obj.keyframes {
                if let Some(eval) = evaluate_keyframes_at_frame(kfs, frame, easing) {
                    obj.position = eval.position;
                    obj.rotation = eval.rotation;
                    obj.scale = eval.scale;
                }
            }
        }
    }

    pub fn export_scene_obj(&self) -> String {
        let mut world_meshes: Vec<(String, MeshData)> = Vec::new();
        for obj in &self.objects {
            if !obj.visible
                || matches!(
                    obj.primitive,
                    MeshPrimitiveType::PointLight | MeshPrimitiveType::SpotLight
                )
            {
                continue;
            }
            if let Some(mesh) = self.mesh_cache.get(&obj.id) {
                let mut cloned = mesh.clone();
                cloned.transform(object_model_matrix(obj.position, obj.rotation, obj.scale));
                world_meshes.push((obj.name.clone(), cloned));
            }
        }
        let refs: Vec<(&str, &MeshData)> = world_meshes
            .iter()
            .map(|(n, m)| (n.as_str(), m))
            .collect();
        export_obj(&refs)
    }

    pub fn export_scene_stl(&self) -> Vec<u8> {
        let mut world_meshes: Vec<MeshData> = Vec::new();
        for obj in &self.objects {
            if !obj.visible
                || matches!(
                    obj.primitive,
                    MeshPrimitiveType::PointLight | MeshPrimitiveType::SpotLight
                )
            {
                continue;
            }
            if let Some(mesh) = self.mesh_cache.get(&obj.id) {
                let mut cloned = mesh.clone();
                cloned.transform(object_model_matrix(obj.position, obj.rotation, obj.scale));
                world_meshes.push(cloned);
            }
        }
        let refs: Vec<&MeshData> = world_meshes.iter().collect();
        export_binary_stl(&refs)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::types::{KeyframeData, MaterialConfig, ModifierConfig, SculptBrush};

    fn sample_cube() -> SceneObjectData {
        SceneObjectData {
            id: "cube-1".to_string(),
            name: "Bevel Cube".to_string(),
            primitive: MeshPrimitiveType::Cube,
            visible: true,
            position: [0.0, 0.0, 0.0],
            rotation: [0.0, 0.0, 0.0],
            scale: [1.0, 1.0, 1.0],
            material: MaterialConfig {
                color: "#e87d0d".to_string(),
                metalness: 0.5,
                roughness: 0.3,
                clearcoat: 0.2,
                transmission: 0.0,
                ior: 1.5,
                emissive: "#000000".to_string(),
                emissive_intensity: 0.0,
                flat_shading: false,
                wireframe_overlay: false,
                texture_type: "none".to_string(),
                texture_repeat: 2.0,
                bump_scale: 0.02,
                light_intensity: None,
                light_distance: None,
            },
            modifiers: ModifierConfig::default(),
            keyframes: Some(vec![
                KeyframeData {
                    frame: 1.0,
                    position: [0.0, 0.0, 0.0],
                    rotation: [0.0, 0.0, 0.0],
                    scale: [1.0, 1.0, 1.0],
                },
                KeyframeData {
                    frame: 60.0,
                    position: [0.0, 2.0, 0.0],
                    rotation: [0.0, 180.0, 0.0],
                    scale: [1.0, 1.0, 1.0],
                },
            ]),
            sculpt_positions: None,
        }
    }

    #[test]
    fn sculpt_symmetry_and_stl_export_work() {
        let mut engine = MobileStudioEngine::new();
        engine.objects.push(sample_cube());
        engine.rebuild_all_meshes();

        let settings = SculptSettings {
            brush: SculptBrush::Draw,
            radius: 0.6,
            strength: 0.3,
            invert: false,
            symmetry_x: true,
        };
        let modified = engine.sculpt_object(
            "cube-1",
            Vec3::new(0.7, 0.7, 0.0),
            Vec3::X,
            &settings,
        );
        assert!(modified);

        let stl = engine.export_scene_stl();
        assert!(stl.len() > 84);
        assert!(engine.undo());
    }

    #[test]
    fn keyframe_interpolation_evaluates_midpoint() {
        let cube = sample_cube();
        let eval = evaluate_keyframes_at_frame(
            cube.keyframes.as_deref().unwrap(),
            30.5,
            AnimationEasing::Linear,
        )
        .unwrap();
        assert!((eval.position[1] - 1.0).abs() < 0.01);
        assert!((eval.rotation[1] - 90.0).abs() < 0.5);
    }
}
