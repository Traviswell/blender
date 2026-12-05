# Blender Mobile Rust Engine (`blender_mobile_rust`)

This crate is the native Rust rewrite of the Blender Mobile 3D modeling, sculpting, modifier, animation, and export core. It matches the `.bws.json` scene schema used by the web/PWA viewport and compiles to both **Android NDK (`arm64-v8a`)** and **WebAssembly (`wasm32-unknown-unknown`)**.

## Modules
- `src/types.rs` — Serde scene schema (`SceneObjectData`, `SculptSettings`, `ModifierConfig`, `KeyframeData`, `TimelineState`)
- `src/mesh.rs` — Procedural mesh generation, vertex normal calculation, bounding boxes, and Wavefront `.obj` / binary `.stl` exporters
- `src/sculpt.rs` — All 6 sculpt brushes (`Draw`, `Inflate`, `Pinch`, `Flatten`, `Crease`, `Smooth`) + X-axis symmetry mirroring
- `src/edit.rs` — Welded vertex picking, translation, and mesh edit ops (`ExtrudeNormal`, `Noise`, `Spherize`, `SnapGrid`)
- `src/deform.rs` — Non-destructive modifiers (`Twist`, `Taper`, `Bend`, `MirrorX`, Linear & Radial `Array`)
- `src/animation.rs` — Keyframe timeline evaluation with `Smooth`, `Linear`, and `Bounce` easing curves
- `src/android_jni.rs` + `android/RustEngine.kt` — Android JNI bridge (`libblender_mobile_rust.so`)
- `src/wasm.rs` — `wasm-bindgen` exports (`WasmStudioEngine`)

## Build Commands

### 1. Run Rust Unit Tests
```bash
cargo test
```

### 2. Build for Android (`arm64-v8a` / Jetpack Compose via `cargo-ndk`)
```bash
rustup target add aarch64-linux-android armv7-linux-androideabi
cargo install cargo-ndk
cargo ndk -t arm64-v8a -t armeabi-v7a -o ./android/jniLibs build --release --features android
```

### 3. Build for WebAssembly (`wasm-pack`)
```bash
cargo install wasm-pack
wasm-pack build --target web --features wasm
```
