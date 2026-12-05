use glam::Vec3;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum MeshPrimitiveType {
    Suzanne,
    Cube,
    UvSphere,
    IcoSphere,
    Cylinder,
    Cone,
    Torus,
    TorusKnot,
    Capsule,
    Gem,
    Plane,
    Turntable,
    PointLight,
    SpotLight,
    Imported,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ShadingMode {
    Wireframe,
    Solid,
    Matcap,
    Material,
    Rendered,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum InteractionMode {
    Object,
    Edit,
    Sculpt,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum SculptBrush {
    Draw,
    Inflate,
    Pinch,
    Flatten,
    Crease,
    Smooth,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum AnimationEasing {
    Smooth,
    Linear,
    Bounce,
}

impl Default for AnimationEasing {
    fn default() -> Self {
        Self::Smooth
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum EditOperation {
    ExtrudeNormal,
    Noise,
    Spherize,
    SnapGrid,
    SmoothMesh,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SculptSettings {
    pub brush: SculptBrush,
    pub radius: f32,
    pub strength: f32,
    pub invert: bool,
    pub symmetry_x: bool,
}

impl Default for SculptSettings {
    fn default() -> Self {
        Self {
            brush: SculptBrush::Draw,
            radius: 0.42,
            strength: 0.22,
            invert: false,
            symmetry_x: false,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MaterialConfig {
    pub color: String,
    pub metalness: f32,
    pub roughness: f32,
    pub clearcoat: f32,
    #[serde(default)]
    pub transmission: f32,
    #[serde(default = "default_ior")]
    pub ior: f32,
    pub emissive: String,
    pub emissive_intensity: f32,
    pub flat_shading: bool,
    pub wireframe_overlay: bool,
    #[serde(default = "default_texture_type")]
    pub texture_type: String,
    #[serde(default = "default_texture_repeat")]
    pub texture_repeat: f32,
    #[serde(default = "default_bump_scale")]
    pub bump_scale: f32,
    #[serde(default)]
    pub light_intensity: Option<f32>,
    #[serde(default)]
    pub light_distance: Option<f32>,
}

fn default_ior() -> f32 {
    1.5
}
fn default_texture_type() -> String {
    "none".to_string()
}
fn default_texture_repeat() -> f32 {
    2.0
}
fn default_bump_scale() -> f32 {
    0.02
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModifierConfig {
    pub subdivision: u8,
    pub bevel: f32,
    pub array_count: usize,
    pub array_offset: f32,
    #[serde(default)]
    pub array_radial: bool,
    pub mirror_x: bool,
    pub twist: f32,
    #[serde(default)]
    pub taper: f32,
    #[serde(default)]
    pub bend: f32,
}

impl Default for ModifierConfig {
    fn default() -> Self {
        Self {
            subdivision: 1,
            bevel: 0.08,
            array_count: 1,
            array_offset: 2.2,
            array_radial: false,
            mirror_x: false,
            twist: 0.0,
            taper: 0.0,
            bend: 0.0,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KeyframeData {
    pub frame: f32,
    pub position: [f32; 3],
    pub rotation: [f32; 3],
    pub scale: [f32; 3],
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SceneObjectData {
    pub id: String,
    pub name: String,
    pub primitive: MeshPrimitiveType,
    pub visible: bool,
    pub position: [f32; 3],
    pub rotation: [f32; 3],
    pub scale: [f32; 3],
    pub material: MaterialConfig,
    pub modifiers: ModifierConfig,
    #[serde(default)]
    pub keyframes: Option<Vec<KeyframeData>>,
    #[serde(default)]
    pub sculpt_positions: Option<BTreeMap<usize, Vec<f32>>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TimelineState {
    pub playing: bool,
    pub current_frame: u32,
    pub total_frames: u32,
    pub fps: u32,
    #[serde(rename = "loop")]
    pub loop_playback: bool,
    #[serde(default)]
    pub easing: AnimationEasing,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectDocument {
    pub version: u32,
    pub app: String,
    pub objects: Vec<SceneObjectData>,
    #[serde(default)]
    pub timeline: Option<TimelineState>,
}

#[derive(Debug, Clone)]
pub struct MeshData {
    pub positions: Vec<Vec3>,
    pub normals: Vec<Vec3>,
    pub indices: Vec<u32>,
}

#[derive(Debug, Clone, Copy)]
pub struct BoundingBox {
    pub min: Vec3,
    pub max: Vec3,
}

impl BoundingBox {
    pub fn size(&self) -> Vec3 {
        self.max - self.min
    }
}
