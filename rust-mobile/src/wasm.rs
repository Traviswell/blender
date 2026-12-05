#![cfg(feature = "wasm")]

use crate::types::{EditOperation, SculptSettings};
use crate::MobileStudioEngine;
use glam::Vec3;
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub struct WasmStudioEngine {
    inner: MobileStudioEngine,
}

#[wasm_bindgen]
impl WasmStudioEngine {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self {
            inner: MobileStudioEngine::new(),
        }
    }

    pub fn load_project_json(&mut self, json: &str) -> Result<(), JsValue> {
        self.inner
            .load_project_json(json)
            .map_err(|e| JsValue::from_str(&e))
    }

    pub fn export_project_json(&self) -> Result<String, JsValue> {
        self.inner
            .export_project_json()
            .map_err(|e| JsValue::from_str(&e))
    }

    pub fn sculpt_object(
        &mut self,
        object_id: &str,
        hx: f32,
        hy: f32,
        hz: f32,
        nx: f32,
        ny: f32,
        nz: f32,
        settings_json: &str,
    ) -> Result<bool, JsValue> {
        let settings: SculptSettings = serde_json::from_str(settings_json)
            .map_err(|e| JsValue::from_str(&format!("Invalid sculpt settings: {e}")))?;
        Ok(self.inner.sculpt_object(
            object_id,
            Vec3::new(hx, hy, hz),
            Vec3::new(nx, ny, nz),
            &settings,
        ))
    }

    pub fn run_edit_op(&mut self, object_id: &str, op_name: &str, amount: f32) -> bool {
        let op = match op_name {
            "extrude_normal" => EditOperation::ExtrudeNormal,
            "noise" => EditOperation::Noise,
            "spherize" => EditOperation::Spherize,
            "snap_grid" => EditOperation::SnapGrid,
            "smooth_mesh" => EditOperation::SmoothMesh,
            _ => return false,
        };
        self.inner.run_edit_operation(object_id, op, amount)
    }

    pub fn translate_vertices_at_point(
        &mut self,
        object_id: &str,
        px: f32,
        py: f32,
        pz: f32,
        dx: f32,
        dy: f32,
        dz: f32,
        proportional_radius: f32,
    ) -> bool {
        self.inner.translate_vertices_at_point(
            object_id,
            Vec3::new(px, py, pz),
            Vec3::new(dx, dy, dz),
            proportional_radius,
        )
    }

    pub fn export_obj(&self) -> String {
        self.inner.export_scene_obj()
    }

    pub fn export_stl(&self) -> Vec<u8> {
        self.inner.export_scene_stl()
    }
}
