#![cfg(feature = "android")]

use crate::types::{EditOperation, SculptSettings};
use crate::MobileStudioEngine;
use glam::Vec3;
use jni::objects::{JClass, JString};
use jni::sys::{jboolean, jbyteArray, jfloat, jlong, jstring, JNI_FALSE, JNI_TRUE};
use jni::JNIEnv;

#[no_mangle]
pub extern "system" fn Java_com_blenderweb_mobile_RustEngine_nativeCreateEngine(
    _env: JNIEnv,
    _class: JClass,
) -> jlong {
    let engine = Box::new(MobileStudioEngine::new());
    Box::into_raw(engine) as jlong
}

#[no_mangle]
pub extern "system" fn Java_com_blenderweb_mobile_RustEngine_nativeDestroyEngine(
    _env: JNIEnv,
    _class: JClass,
    handle: jlong,
) {
    if handle != 0 {
        unsafe {
            drop(Box::from_raw(handle as *mut MobileStudioEngine));
        }
    }
}

#[no_mangle]
pub extern "system" fn Java_com_blenderweb_mobile_RustEngine_nativeLoadProjectJson(
    mut env: JNIEnv,
    _class: JClass,
    handle: jlong,
    json_str: JString,
) -> jboolean {
    if handle == 0 {
        return JNI_FALSE;
    }
    let engine = unsafe { &mut *(handle as *mut MobileStudioEngine) };
    let Ok(input) = env.get_string(&json_str) else {
        return JNI_FALSE;
    };
    let text: String = input.into();
    if engine.load_project_json(&text).is_ok() {
        JNI_TRUE
    } else {
        JNI_FALSE
    }
}

#[no_mangle]
pub extern "system" fn Java_com_blenderweb_mobile_RustEngine_nativeExportProjectJson(
    env: JNIEnv,
    _class: JClass,
    handle: jlong,
) -> jstring {
    if handle == 0 {
        return std::ptr::null_mut();
    }
    let engine = unsafe { &*(handle as *mut MobileStudioEngine) };
    match engine.export_project_json() {
        Ok(json) => env
            .new_string(json)
            .map(|s| s.into_raw())
            .unwrap_or(std::ptr::null_mut()),
        Err(_) => std::ptr::null_mut(),
    }
}

#[no_mangle]
pub extern "system" fn Java_com_blenderweb_mobile_RustEngine_nativeApplySculptStroke(
    mut env: JNIEnv,
    _class: JClass,
    handle: jlong,
    object_id: JString,
    hx: jfloat,
    hy: jfloat,
    hz: jfloat,
    nx: jfloat,
    ny: jfloat,
    nz: jfloat,
    settings_json: JString,
) -> jboolean {
    if handle == 0 {
        return JNI_FALSE;
    }
    let engine = unsafe { &mut *(handle as *mut MobileStudioEngine) };
    let Ok(id_j) = env.get_string(&object_id) else {
        return JNI_FALSE;
    };
    let Ok(settings_j) = env.get_string(&settings_json) else {
        return JNI_FALSE;
    };
    let id: String = id_j.into();
    let settings_str: String = settings_j.into();
    let Ok(settings) = serde_json::from_str::<SculptSettings>(&settings_str) else {
        return JNI_FALSE;
    };

    let changed = engine.sculpt_object(
        &id,
        Vec3::new(hx, hy, hz),
        Vec3::new(nx, ny, nz),
        &settings,
    );
    if changed {
        JNI_TRUE
    } else {
        JNI_FALSE
    }
}

#[no_mangle]
pub extern "system" fn Java_com_blenderweb_mobile_RustEngine_nativeRunEditOp(
    mut env: JNIEnv,
    _class: JClass,
    handle: jlong,
    object_id: JString,
    op_name: JString,
    amount: jfloat,
) -> jboolean {
    if handle == 0 {
        return JNI_FALSE;
    }
    let engine = unsafe { &mut *(handle as *mut MobileStudioEngine) };
    let Ok(id_j) = env.get_string(&object_id) else {
        return JNI_FALSE;
    };
    let Ok(op_j) = env.get_string(&op_name) else {
        return JNI_FALSE;
    };
    let id: String = id_j.into();
    let op_str: String = op_j.into();
    let op = match op_str.as_str() {
        "extrude_normal" => EditOperation::ExtrudeNormal,
        "noise" => EditOperation::Noise,
        "spherize" => EditOperation::Spherize,
        "snap_grid" => EditOperation::SnapGrid,
        "smooth_mesh" => EditOperation::SmoothMesh,
        _ => return JNI_FALSE,
    };

    if engine.run_edit_operation(&id, op, amount) {
        JNI_TRUE
    } else {
        JNI_FALSE
    }
}

#[no_mangle]
pub extern "system" fn Java_com_blenderweb_mobile_RustEngine_nativeTranslateVertices(
    mut env: JNIEnv,
    _class: JClass,
    handle: jlong,
    object_id: JString,
    px: jfloat,
    py: jfloat,
    pz: jfloat,
    dx: jfloat,
    dy: jfloat,
    dz: jfloat,
    proportional_radius: jfloat,
) -> jboolean {
    if handle == 0 {
        return JNI_FALSE;
    }
    let engine = unsafe { &mut *(handle as *mut MobileStudioEngine) };
    let Ok(id_j) = env.get_string(&object_id) else {
        return JNI_FALSE;
    };
    let id: String = id_j.into();
    if engine.translate_vertices_at_point(
        &id,
        Vec3::new(px, py, pz),
        Vec3::new(dx, dy, dz),
        proportional_radius,
    ) {
        JNI_TRUE
    } else {
        JNI_FALSE
    }
}

#[no_mangle]
pub extern "system" fn Java_com_blenderweb_mobile_RustEngine_nativeExportObj(
    env: JNIEnv,
    _class: JClass,
    handle: jlong,
) -> jstring {
    if handle == 0 {
        return std::ptr::null_mut();
    }
    let engine = unsafe { &*(handle as *mut MobileStudioEngine) };
    let obj = engine.export_scene_obj();
    env.new_string(obj)
        .map(|s| s.into_raw())
        .unwrap_or(std::ptr::null_mut())
}

#[no_mangle]
pub extern "system" fn Java_com_blenderweb_mobile_RustEngine_nativeExportStl(
    env: JNIEnv,
    _class: JClass,
    handle: jlong,
) -> jbyteArray {
    if handle == 0 {
        return std::ptr::null_mut();
    }
    let engine = unsafe { &*(handle as *mut MobileStudioEngine) };
    let bytes = engine.export_scene_stl();
    env.byte_array_from_slice(&bytes)
        .map(|arr| arr.into_raw())
        .unwrap_or(std::ptr::null_mut())
}
