package com.blenderweb.mobile

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

enum class MobileShadingMode(val label: String) {
    WIRE("Wire"),
    SOLID("Solid"),
    MATCAP("MatCap"),
    LOOKDEV("Lookdev"),
    RENDER("Render"),
}

enum class MobileInteractionMode(val label: String) {
    OBJECT("Obj"),
    EDIT("Edit"),
    SCULPT("Sculpt"),
}

/**
 * Android Jetpack Compose UI shell wired to the native Rust 3D engine (`RustEngine`).
 * Matches the thumb-zone studio layout of the Blender Web PWA.
 */
@Composable
fun StudioScreen(
    engine: RustEngine,
    selectedObjectId: String,
    selectedObjectName: String,
    onExportStlBytes: (ByteArray) -> Unit,
    onViewportRenderRequest: () -> Unit,
) {
    var shadingMode by remember { mutableStateOf(MobileShadingMode.LOOKDEV) }
    var interactionMode by remember { mutableStateOf(MobileInteractionMode.OBJECT) }
    var proportionalEnabled by remember { mutableStateOf(false) }
    var proportionalRadius by remember { mutableFloatStateOf(0.75f) }
    var sculptRadius by remember { mutableFloatStateOf(0.42f) }
    var sculptStrength by remember { mutableFloatStateOf(0.22f) }
    var symmetryX by remember { mutableStateOf(true) }

    val bgObsidian = Color(0xFF18181B)
    val surfacePanel = Color(0xFF222227)
    val accentOrange = Color(0xFFE87D0D)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(bgObsidian)
            .systemBarsPadding()
    ) {
        // Top Header: Brand, Shading Switcher, STL Export
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp)
                .background(bgObsidian)
                .padding(horizontal = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(
                text = "Blender Mobile",
                color = Color(0xFFF4F4F5),
                fontSize = 15.sp,
                fontWeight = FontWeight.Bold
            )

            LazyRow(
                horizontalArrangement = Arrangement.spacedBy(4.dp),
                modifier = Modifier
                    .background(surfacePanel, RoundedCornerShape(12.dp))
                    .padding(3.dp)
            ) {
                items(MobileShadingMode.entries) { mode ->
                    val active = shadingMode == mode
                    Button(
                        onClick = {
                            shadingMode = mode
                            onViewportRenderRequest()
                        },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (active) accentOrange else Color.Transparent,
                            contentColor = if (active) Color(0xFF09090B) else Color(0xFFA1A1AA)
                        ),
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                        modifier = Modifier.height(34.dp),
                        shape = RoundedCornerShape(8.dp)
                    ) {
                        Text(text = mode.label, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                    }
                }
            }

            Button(
                onClick = {
                    engine.exportStl()?.let(onExportStlBytes)
                },
                colors = ButtonDefaults.buttonColors(
                    containerColor = Color(0xFFF4F4F5),
                    contentColor = Color(0xFF09090B)
                ),
                contentPadding = PaddingValues(horizontal = 12.dp),
                modifier = Modifier.height(36.dp),
                shape = RoundedCornerShape(10.dp)
            ) {
                Text(text = "STL", fontSize = 12.sp, fontWeight = FontWeight.Bold)
            }
        }

        // OpenGL ES / Vulkan Viewport Surface Host
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .background(Color(0xFF141417))
        ) {
            // Top-left Mode Switcher
            Column(
                modifier = Modifier
                    .align(Alignment.TopStart)
                    .padding(12.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text(
                    text = "$selectedObjectName · ${interactionMode.label} Mode",
                    color = Color(0xFFD4D4D8),
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium
                )
                Row(
                    modifier = Modifier
                        .background(surfacePanel, RoundedCornerShape(10.dp))
                        .padding(3.dp),
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    MobileInteractionMode.entries.forEach { mode ->
                        val active = interactionMode == mode
                        Button(
                            onClick = { interactionMode = mode },
                            colors = ButtonDefaults.buttonColors(
                                containerColor = if (active) accentOrange else Color.Transparent,
                                contentColor = if (active) Color(0xFF09090B) else Color(0xFFA1A1AA)
                            ),
                            contentPadding = PaddingValues(horizontal = 10.dp),
                            modifier = Modifier.height(34.dp),
                            shape = RoundedCornerShape(8.dp)
                        ) {
                            Text(text = mode.label, fontSize = 11.sp)
                        }
                    }
                }
            }
        }

        // Bottom Thumb-Zone Tool Sheet
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(surfacePanel)
                .padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            if (interactionMode == MobileInteractionMode.EDIT) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Button(
                        onClick = { proportionalEnabled = !proportionalEnabled },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (proportionalEnabled) accentOrange else bgObsidian,
                            contentColor = if (proportionalEnabled) Color(0xFF09090B) else Color(0xFFE4E4E7)
                        ),
                        modifier = Modifier.height(44.dp),
                        shape = RoundedCornerShape(10.dp)
                    ) {
                        Text(
                            text = if (proportionalEnabled) "Proportional: On" else "Proportional: Off",
                            fontSize = 12.sp
                        )
                    }
                    Slider(
                        value = proportionalRadius,
                        onValueChange = { proportionalRadius = it },
                        valueRange = 0.25f..2.0f,
                        enabled = proportionalEnabled,
                        modifier = Modifier.weight(1f)
                    )
                }

                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    val ops = listOf(
                        "Extrude +" to ("extrude_normal" to 0.12f),
                        "Inset -" to ("extrude_normal" to -0.12f),
                        "Smooth Mesh" to ("smooth_mesh" to 0.45f),
                        "Spherize" to ("spherize" to 0.25f),
                        "Noise" to ("noise" to 0.08f),
                        "Snap Grid" to ("snap_grid" to 0.25f),
                    )
                    items(ops) { (title, spec) ->
                        Button(
                            onClick = {
                                if (engine.runEditOperation(selectedObjectId, spec.first, spec.second)) {
                                    onViewportRenderRequest()
                                }
                            },
                            colors = ButtonDefaults.buttonColors(
                                containerColor = bgObsidian,
                                contentColor = Color(0xFFF4F4F5)
                            ),
                            modifier = Modifier.height(44.dp),
                            shape = RoundedCornerShape(10.dp)
                        ) {
                            Text(text = title, fontSize = 12.sp)
                        }
                    }
                }
            } else if (interactionMode == MobileInteractionMode.SCULPT) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Button(
                        onClick = { symmetryX = !symmetryX },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (symmetryX) Color(0xFF0284C7) else bgObsidian,
                            contentColor = Color.White
                        ),
                        modifier = Modifier.height(44.dp),
                        shape = RoundedCornerShape(10.dp)
                    ) {
                        Text(text = if (symmetryX) "Mirror X: On" else "Mirror X: Off", fontSize = 12.sp)
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Radius: ${"%.2f".format(sculptRadius)}m", color = Color(0xFFD4D4D8), fontSize = 11.sp)
                        Slider(
                            value = sculptRadius,
                            onValueChange = { sculptRadius = it },
                            valueRange = 0.15f..1.1f
                        )
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Strength: ${"%.2f".format(sculptStrength)}", color = Color(0xFFD4D4D8), fontSize = 11.sp)
                        Slider(
                            value = sculptStrength,
                            onValueChange = { sculptStrength = it },
                            valueRange = 0.05f..0.55f
                        )
                    }
                }
            } else {
                Text(
                    text = "Tap mesh to select · One finger orbit · Two fingers pan/zoom",
                    color = Color(0xFFA1A1AA),
                    fontSize = 12.sp
                )
            }
        }
    }
}
