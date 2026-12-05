package com.blenderweb.mobile

/**
 * Kotlin JNI bridge to the compiled `libblender_mobile_rust.so` Android NDK library.
 * Build native library with:
 *   cargo ndk -t arm64-v8a -o app/src/main/jniLibs build --release --features android
 */
class RustEngine : AutoCloseable {
    private var nativeHandle: Long = nativeCreateEngine()

    fun loadProjectJson(json: String): Boolean {
        check(nativeHandle != 0L) { "RustEngine has been closed" }
        return nativeLoadProjectJson(nativeHandle, json)
    }

    fun exportProjectJson(): String? {
        check(nativeHandle != 0L) { "RustEngine has been closed" }
        return nativeExportProjectJson(nativeHandle)
    }

    fun applySculptStroke(
        objectId: String,
        hx: Float,
        hy: Float,
        hz: Float,
        nx: Float,
        ny: Float,
        nz: Float,
        settingsJson: String
    ): Boolean {
        check(nativeHandle != 0L) { "RustEngine has been closed" }
        return nativeApplySculptStroke(
            nativeHandle,
            objectId,
            hx, hy, hz,
            nx, ny, nz,
            settingsJson
        )
    }

    fun runEditOperation(objectId: String, opName: String, amount: Float): Boolean {
        check(nativeHandle != 0L) { "RustEngine has been closed" }
        return nativeRunEditOp(nativeHandle, objectId, opName, amount)
    }

    fun translateVertices(
        objectId: String,
        px: Float,
        py: Float,
        pz: Float,
        dx: Float,
        dy: Float,
        dz: Float,
        proportionalRadius: Float
    ): Boolean {
        check(nativeHandle != 0L) { "RustEngine has been closed" }
        return nativeTranslateVertices(
            nativeHandle,
            objectId,
            px, py, pz,
            dx, dy, dz,
            proportionalRadius
        )
    }

    fun exportObj(): String? {
        check(nativeHandle != 0L) { "RustEngine has been closed" }
        return nativeExportObj(nativeHandle)
    }

    fun exportStl(): ByteArray? {
        check(nativeHandle != 0L) { "RustEngine has been closed" }
        return nativeExportStl(nativeHandle)
    }

    override fun close() {
        if (nativeHandle != 0L) {
            nativeDestroyEngine(nativeHandle)
            nativeHandle = 0L
        }
    }

    companion object {
        init {
            System.loadLibrary("blender_mobile_rust")
        }

        @JvmStatic external fun nativeCreateEngine(): Long
        @JvmStatic external fun nativeDestroyEngine(handle: Long)
        @JvmStatic external fun nativeLoadProjectJson(handle: Long, json: String): Boolean
        @JvmStatic external fun nativeExportProjectJson(handle: Long): String?
        @JvmStatic external fun nativeApplySculptStroke(
            handle: Long,
            objectId: String,
            hx: Float, hy: Float, hz: Float,
            nx: Float, ny: Float, nz: Float,
            settingsJson: String
        ): Boolean
        @JvmStatic external fun nativeRunEditOp(
            handle: Long,
            objectId: String,
            opName: String,
            amount: Float
        ): Boolean
        @JvmStatic external fun nativeTranslateVertices(
            handle: Long,
            objectId: String,
            px: Float, py: Float, pz: Float,
            dx: Float, dy: Float, dz: Float,
            proportionalRadius: Float
        ): Boolean
        @JvmStatic external fun nativeExportObj(handle: Long): String?
        @JvmStatic external fun nativeExportStl(handle: Long): ByteArray?
    }
}
