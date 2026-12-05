import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import {
  CameraPreset,
  CapturedMediaItem,
  InteractionMode,
  ProportionalEditSettings,
  SceneObjectData,
  SceneStats,
  SculptSettings,
  ShadingMode,
  TimelineState,
  TransformMode,
  TransformSpace,
  WorldSettings,
} from '../types/scene';
import {
  buildProceduralObjectGroup,
  computeSceneStats,
  disposeObjectHierarchy,
} from '../engine/geometryBuilder';
import {
  createContactShadowPlane,
  createObjectMaterials,
  createStudioGridPlane,
} from '../engine/materials';
import { BG_TONES, LIGHTING_RIG_PRESETS } from '../engine/presets';
import {
  applySculptStrokeToGroup,
  computeMirroredWorldHit,
  extractSculptPositions,
} from '../engine/sculptEngine';
import {
  applyMeshEditOperation,
  buildVertexHandleOverlay,
  findWeldedVerticesAtPoint,
  getVertexSelectionWorldPosition,
  MeshEditOp,
  translateSelectedVertices,
  VertexSelection,
} from '../engine/editModeEngine';
import { evaluateKeyframesAtFrame } from '../engine/animationEngine';

export interface ViewportHandle {
  setCameraPreset: (preset: CameraPreset | 'frame') => void;
  exportPNG: () => void;
  capturePhoto: (autoDownload?: boolean) => Promise<CapturedMediaItem | null>;
  startVideoRecording: (mode: 'manual' | 'animation') => boolean;
  stopVideoRecording: () => void;
  exportGLB: () => void;
  exportOBJ: () => void;
  exportSTL: () => void;
  dropSelectedToFloor: () => void;
  runEditOperation: (op: MeshEditOp, amount: number) => void;
  clearVertexSelection: () => void;
}

interface ViewportCanvasProps {
  objects: SceneObjectData[];
  selectedId: string | null;
  interactionMode: InteractionMode;
  sculptSettings: SculptSettings;
  proportionalEdit: ProportionalEditSettings;
  shadingMode: ShadingMode;
  transformMode: TransformMode;
  transformSpace: TransformSpace;
  snapEnabled: boolean;
  world: WorldSettings;
  timeline: TimelineState;
  onSelectObject: (id: string | null) => void;
  onTransformObject: (
    id: string,
    position: [number, number, number],
    rotation: [number, number, number],
    scale: [number, number, number],
    commitHistory?: boolean
  ) => void;
  onCommitSculpt: (id: string, sculptPositions: Record<number, number[]>) => void;
  onVertexSelectionChange: (count: number) => void;
  onTimelineFrameUpdate: (frame: number) => void;
  onTimelinePlayingChange: (playing: boolean) => void;
  onStatsChange: (stats: SceneStats) => void;
  onMediaCaptured?: (item: CapturedMediaItem) => void;
  onRecordingStateChange?: (recording: boolean, elapsedSec: number) => void;
}

const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _box = new THREE.Box3();
const _center = new THREE.Vector3();
const _size = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _upVec = new THREE.Vector3(0, 0, 1);
const _hitNormalWorld = new THREE.Vector3();
const _mirrorPointWorld = new THREE.Vector3();
const _mirrorNormalWorld = new THREE.Vector3();
const _normalMatrix = new THREE.Matrix3();
const _deltaVec = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function applySubPartAnimation(group: THREE.Group, frame: number) {
  const redOn = Math.sin(frame * 0.95) >= 0;
  group.traverse((child) => {
    const role = child.userData.animRole as string | undefined;
    if (!role) return;
    if (role === 'leg_fl') {
      child.rotation.x = Math.sin(frame * 0.72) * 0.62;
    } else if (role === 'leg_fr') {
      child.rotation.x = Math.sin(frame * 0.72 + 0.55) * 0.62;
    } else if (role === 'leg_bl') {
      child.rotation.x = -Math.sin(frame * 0.72) * 0.62;
    } else if (role === 'leg_br') {
      child.rotation.x = -Math.sin(frame * 0.72 + 0.55) * 0.62;
    } else if (role === 'cow_tail') {
      child.rotation.z = Math.sin(frame * 0.95) * 0.45;
    } else if (role === 'cow_head') {
      child.rotation.y = Math.sin(frame * 0.35) * 0.22;
      child.rotation.x = Math.cos(frame * 0.72) * 0.08;
    } else if (role === 'wheel') {
      child.rotation.x = frame * 0.78;
    } else if (role === 'siren_red') {
      child.scale.setScalar(redOn ? 1.2 : 0.95);
      const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
      if (mat && 'emissiveIntensity' in mat) {
        mat.emissiveIntensity = redOn ? 4.4 : 0.25;
      }
    } else if (role === 'siren_blue') {
      child.scale.setScalar(!redOn ? 1.2 : 0.95);
      const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
      if (mat && 'emissiveIntensity' in mat) {
        mat.emissiveIntensity = !redOn ? 4.4 : 0.25;
      }
    }
  });
}

export const ViewportCanvas = forwardRef<ViewportHandle, ViewportCanvasProps>(
  (
    {
      objects,
      selectedId,
      interactionMode,
      sculptSettings,
      proportionalEdit,
      shadingMode,
      transformMode,
      transformSpace,
      snapEnabled,
      world,
      timeline,
      onSelectObject,
      onTransformObject,
      onCommitSculpt,
      onVertexSelectionChange,
      onTimelineFrameUpdate,
      onTimelinePlayingChange,
      onStatsChange,
      onMediaCaptured,
      onRecordingStateChange,
    },
    ref
  ) => {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [contextLost, setContextLost] = useState(false);

    const propsRef = useRef({
      objects,
      selectedId,
      interactionMode,
      sculptSettings,
      proportionalEdit,
      shadingMode,
      transformMode,
      transformSpace,
      snapEnabled,
      world,
      timeline,
      onSelectObject,
      onTransformObject,
      onCommitSculpt,
      onVertexSelectionChange,
      onTimelineFrameUpdate,
      onTimelinePlayingChange,
      onStatsChange,
      onMediaCaptured,
      onRecordingStateChange,
    });
    propsRef.current = {
      objects,
      selectedId,
      interactionMode,
      sculptSettings,
      proportionalEdit,
      shadingMode,
      transformMode,
      transformSpace,
      snapEnabled,
      world,
      timeline,
      onSelectObject,
      onTransformObject,
      onCommitSculpt,
      onVertexSelectionChange,
      onTimelineFrameUpdate,
      onTimelinePlayingChange,
      onStatsChange,
      onMediaCaptured,
      onRecordingStateChange,
    };

    const recorderRef = useRef<{
      recorder: MediaRecorder;
      chunks: BlobPart[];
      mimeType: string;
      startedAt: number;
      timerId: number;
      autoStopId: number | null;
      restoreVisibility: () => void;
      autoTurntable: boolean;
    } | null>(null);
    const forcePlayheadFrameRef = useRef<number | null>(null);

    const engineRef = useRef<{
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      renderer: THREE.WebGLRenderer;
      orbit: OrbitControls;
      gizmo: TransformControls;
      userRoot: THREE.Group;
      meshMap: Map<string, THREE.Group>;
      grid: THREE.Mesh;
      axes: THREE.AxesHelper;
      brushRing: THREE.Mesh;
      mirrorBrushRing: THREE.Mesh;
      vertexOverlay: THREE.Points | null;
      vertexCursor: THREE.Mesh;
      vertexProxy: THREE.Object3D;
      vertexSelection: VertexSelection | null;
      lastProxyPos: THREE.Vector3;
      keyLight: THREE.DirectionalLight;
      rimLight: THREE.DirectionalLight;
      hemiLight: THREE.HemisphereLight;
      isSoftwareGl: boolean;
      maxAnisotropy: number;
      requestRender: () => void;
      startCameraTransition: (pos: THREE.Vector3, look: THREE.Vector3) => void;
      rebuildVertexOverlay: () => void;
      syncTransformFromGizmo: boolean;
      skipNextSculptRebuild: boolean;
    } | null>(null);

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareWebGL();
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
      renderer.setSize(width, height);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = propsRef.current.world.exposure;
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.touchAction = 'none';

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const handleContextRestored = () => {
        setContextLost(false);
        requestRender();
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
      const scene = new THREE.Scene();
      const bgHex = BG_TONES[propsRef.current.world.bgTone];
      scene.background = new THREE.Color(bgHex);
      scene.fog = new THREE.FogExp2(bgHex, 0.018);

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTexture;
      pmremGenerator.dispose();

      const camera = new THREE.PerspectiveCamera(
        propsRef.current.world.fov,
        width / height,
        0.1,
        150
      );
      const hasWideTrack = propsRef.current.objects.some((o) => o.primitive === 'highway');
      camera.position.set(hasWideTrack ? 7.6 : 4.8, hasWideTrack ? 5.8 : 3.6, hasWideTrack ? 10.6 : 5.8);

      const rig = LIGHTING_RIG_PRESETS[propsRef.current.world.lightingPreset];
      const hemiLight = new THREE.HemisphereLight(rig.skyColor, rig.groundColor, 0.7);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(rig.keyColor, propsRef.current.world.keyIntensity);
      keyLight.position.set(5.5, 8.5, 5.5);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -7;
      keyLight.shadow.camera.right = 7;
      keyLight.shadow.camera.top = 7;
      keyLight.shadow.camera.bottom = -7;
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 25;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(rig.rimColor, propsRef.current.world.rimIntensity);
      rimLight.position.set(-5.5, 4.5, -5.0);
      scene.add(rimLight);

      const grid = createStudioGridPlane(maxAnisotropy);
      scene.add(grid);

      const contactShadow = createContactShadowPlane();
      scene.add(contactShadow);

      const axes = new THREE.AxesHelper(3.5);
      axes.position.y = 0.006;
      scene.add(axes);

      // Sculpt brush cursor + symmetry mirror cursor
      const brushGeo = new THREE.RingGeometry(0.92, 1.0, 40);
      const brushMat = new THREE.MeshBasicMaterial({
        color: 0xe87d0d,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthTest: false,
      });
      const brushRing = new THREE.Mesh(brushGeo, brushMat);
      brushRing.visible = false;
      brushRing.renderOrder = 20;
      scene.add(brushRing);

      const mirrorBrushMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
        depthTest: false,
      });
      const mirrorBrushRing = new THREE.Mesh(brushGeo, mirrorBrushMat);
      mirrorBrushRing.visible = false;
      mirrorBrushRing.renderOrder = 20;
      scene.add(mirrorBrushRing);

      // Edit mode selected vertex cursor + proxy
      const vertexCursorGeo = new THREE.SphereGeometry(0.065, 12, 12);
      const vertexCursorMat = new THREE.MeshBasicMaterial({
        color: 0x3b82f6,
        depthTest: false,
      });
      const vertexCursor = new THREE.Mesh(vertexCursorGeo, vertexCursorMat);
      vertexCursor.visible = false;
      vertexCursor.renderOrder = 30;
      scene.add(vertexCursor);

      const vertexProxy = new THREE.Object3D();
      scene.add(vertexProxy);

      const userRoot = new THREE.Group();
      userRoot.name = 'BlenderSceneRoot';
      scene.add(userRoot);

      const orbit = new OrbitControls(camera, renderer.domElement);
      orbit.enableDamping = !isSoftwareGl;
      orbit.dampingFactor = 0.08;
      orbit.minDistance = 1.6;
      orbit.maxDistance = 30;
      orbit.maxPolarAngle = Math.PI * 0.495;
      orbit.target.set(0, 0.75, 0);
      orbit.touches = {
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN,
      };
      orbit.update();

      const gizmo = new TransformControls(camera, renderer.domElement);
      gizmo.setSize(1.18);
      scene.add(gizmo.getHelper());

      let frameId = 0;
      let renderBusy = false;
      let renderDirty = false;
      let transitionActive = false;
      let lastTime = performance.now();
      let animFloatFrame = propsRef.current.timeline.currentFrame;
      let lastNotifiedFrame = Math.round(animFloatFrame);

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }


      function applyFrameTransforms(frame: number) {
        const eng = engineRef.current;
        if (!eng) return;
        const rad = THREE.MathUtils.degToRad;
        propsRef.current.objects.forEach((obj) => {
          const group = eng.meshMap.get(obj.id);
          if (!group) return;
          if (obj.primitive === 'cow' || obj.primitive === 'police_car') {
            applySubPartAnimation(group, frame);
          }
          if (!obj.keyframes || obj.keyframes.length === 0) return;
          const easing = propsRef.current.timeline.easing ?? 'smooth';
          const evalResult = evaluateKeyframesAtFrame(obj.keyframes, frame, easing);
          if (evalResult) {
            group.position.set(...evalResult.position);
            group.rotation.set(
              rad(evalResult.rotation[0]),
              rad(evalResult.rotation[1]),
              rad(evalResult.rotation[2])
            );
            group.scale.set(...evalResult.scale);
          }
        });
      }

      function requestRender() {
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame((now) => {
          renderDirty = false;
          const dt = Math.min((now - lastTime) / 1000, 0.1);
          lastTime = now;

          const tl = propsRef.current.timeline;
          if (forcePlayheadFrameRef.current !== null) {
            animFloatFrame = forcePlayheadFrameRef.current;
            lastNotifiedFrame = Math.round(animFloatFrame);
            forcePlayheadFrameRef.current = null;
          }
          if (tl.playing) {
            animFloatFrame += dt * tl.fps;
            let stoppedAtEnd = false;
            if (animFloatFrame >= tl.totalFrames) {
              if (tl.loop) {
                animFloatFrame = 1;
              } else {
                animFloatFrame = tl.totalFrames;
                stoppedAtEnd = true;
              }
            }
            const rounded = Math.round(animFloatFrame);
            applyFrameTransforms(animFloatFrame);
            if (rounded !== lastNotifiedFrame) {
              lastNotifiedFrame = rounded;
              propsRef.current.onTimelineFrameUpdate(rounded);
            }
            if (stoppedAtEnd) {
              propsRef.current.onTimelinePlayingChange(false);
            } else {
              renderDirty = true;
            }
          } else {
            animFloatFrame = tl.currentFrame;
            lastNotifiedFrame = tl.currentFrame;
          }

          if (propsRef.current.world.turntableSpin || recorderRef.current?.autoTurntable) {
            const rpm = recorderRef.current?.autoTurntable
              ? 15
              : propsRef.current.world.turntableRpm;
            const radPerSec = (rpm * Math.PI * 2) / 60;
            userRoot.rotation.y += radPerSec * dt;
            renderDirty = true;
          }

          if (transitionActive) {
            const lambda = 10;
            camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, lambda, dt);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, lambda, dt);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, lambda, dt);

            orbit.target.x = THREE.MathUtils.damp(orbit.target.x, _camTargetLook.x, lambda, dt);
            orbit.target.y = THREE.MathUtils.damp(orbit.target.y, _camTargetLook.y, lambda, dt);
            orbit.target.z = THREE.MathUtils.damp(orbit.target.z, _camTargetLook.z, lambda, dt);

            if (
              camera.position.distanceTo(_camTargetPos) < 0.015 &&
              orbit.target.distanceTo(_camTargetLook) < 0.015
            ) {
              camera.position.copy(_camTargetPos);
              orbit.target.copy(_camTargetLook);
              transitionActive = false;
            } else {
              renderDirty = true;
            }
          }

          const dampingChanged = orbit.update();
          if (dampingChanged && orbit.enableDamping) {
            renderDirty = true;
          }

          renderer.render(scene, camera);

          const done = () => {
            renderBusy = false;
            if (renderDirty) requestRender();
          };
          if (isSoftwareGl) afterDraw(done);
          else done();
        });
      }

      function rebuildVertexOverlay() {
        const eng = engineRef.current;
        if (!eng) return;
        if (eng.vertexOverlay) {
          scene.remove(eng.vertexOverlay);
          eng.vertexOverlay.geometry.dispose();
          (eng.vertexOverlay.material as THREE.Material).dispose();
          eng.vertexOverlay = null;
        }
        if (propsRef.current.interactionMode !== 'edit' || !propsRef.current.selectedId) {
          eng.vertexCursor.visible = false;
          return;
        }
        const group = eng.meshMap.get(propsRef.current.selectedId);
        if (!group || !group.visible) {
          eng.vertexCursor.visible = false;
          return;
        }
        eng.vertexOverlay = buildVertexHandleOverlay(group);
        scene.add(eng.vertexOverlay);
      }

      function startCameraTransition(pos: THREE.Vector3, look: THREE.Vector3) {
        _camTargetPos.copy(pos);
        _camTargetLook.copy(look);
        transitionActive = true;
        lastTime = performance.now();
        requestRender();
      }

      orbit.addEventListener('start', () => {
        transitionActive = false;
      });
      orbit.addEventListener('change', () => {
        requestRender();
      });

      const readGizmoTransform = (commit: boolean) => {
        const eng = engineRef.current;
        if (!eng) return;
        const attached = gizmo.object;
        if (!attached) return;

        // Edit Mode vertex proxy dragging
        if (attached === eng.vertexProxy && eng.vertexSelection && propsRef.current.selectedId) {
          const group = eng.meshMap.get(propsRef.current.selectedId);
          if (group) {
            _deltaVec.subVectors(eng.vertexProxy.position, eng.lastProxyPos);
            eng.lastProxyPos.copy(eng.vertexProxy.position);
            if (_deltaVec.lengthSq() > 1e-10) {
              const propRadius = propsRef.current.proportionalEdit.enabled
                ? propsRef.current.proportionalEdit.radius
                : 0;
              translateSelectedVertices(group, eng.vertexSelection, _deltaVec, true, propRadius);
              eng.vertexCursor.position.copy(eng.vertexProxy.position);
              rebuildVertexOverlay();
            }
            if (commit) {
              eng.skipNextSculptRebuild = true;
              propsRef.current.onCommitSculpt(
                propsRef.current.selectedId,
                extractSculptPositions(group)
              );
            }
          }
          return;
        }

        const objId = attached.userData.sceneObjectId as string | undefined;
        if (!objId) return;

        eng.syncTransformFromGizmo = true;
        const deg = THREE.MathUtils.radToDeg;
        propsRef.current.onTransformObject(
          objId,
          [
            Number(attached.position.x.toFixed(2)),
            Number(attached.position.y.toFixed(2)),
            Number(attached.position.z.toFixed(2)),
          ],
          [
            Number(deg(attached.rotation.x).toFixed(1)),
            Number(deg(attached.rotation.y).toFixed(1)),
            Number(deg(attached.rotation.z).toFixed(1)),
          ],
          [
            Number(attached.scale.x.toFixed(2)),
            Number(attached.scale.y.toFixed(2)),
            Number(attached.scale.z.toFixed(2)),
          ],
          commit
        );
      };

      gizmo.addEventListener('dragging-changed', (event) => {
        orbit.enabled = !event.value;
        if (!event.value) {
          readGizmoTransform(true);
        }
        requestRender();
      });

      gizmo.addEventListener('change', () => {
        requestRender();
      });

      gizmo.addEventListener('objectChange', () => {
        readGizmoTransform(false);
      });

      let downX = 0;
      let downY = 0;
      let isSculpting = false;
      let sculptModified = false;
      let lastSculptMove = 0;

      const updatePointerNdc = (e: PointerEvent) => {
        const rect = renderer.domElement.getBoundingClientRect();
        _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      };

      const raycastSelectedMesh = () => {
        const eng = engineRef.current;
        const selId = propsRef.current.selectedId;
        if (!eng || !selId) return null;
        const group = eng.meshMap.get(selId);
        if (!group || !group.visible) return null;
        _raycaster.setFromCamera(_pointerNdc, camera);
        const hits = _raycaster.intersectObject(group, true);
        return hits.length > 0 ? hits[0] : null;
      };

      const updateBrushRing = (hit: THREE.Intersection | null) => {
        if (!hit || propsRef.current.interactionMode !== 'sculpt') {
          brushRing.visible = false;
          mirrorBrushRing.visible = false;
          return;
        }
        brushRing.visible = true;
        brushRing.position.copy(hit.point);
        if (hit.face) {
          _normalMatrix.getNormalMatrix(hit.object.matrixWorld);
          _hitNormalWorld.copy(hit.face.normal).applyMatrix3(_normalMatrix).normalize();
          brushRing.quaternion.setFromUnitVectors(_upVec, _hitNormalWorld);
          brushRing.position.addScaledVector(_hitNormalWorld, 0.012);
        }
        brushRing.scale.setScalar(propsRef.current.sculptSettings.radius);

        const eng = engineRef.current;
        const selId = propsRef.current.selectedId;
        const group = eng && selId ? eng.meshMap.get(selId) : null;
        if (propsRef.current.sculptSettings.symmetryX && group && hit.face) {
          computeMirroredWorldHit(
            group,
            hit.point,
            _hitNormalWorld,
            _mirrorPointWorld,
            _mirrorNormalWorld
          );
          mirrorBrushRing.visible = true;
          mirrorBrushRing.position.copy(_mirrorPointWorld).addScaledVector(_mirrorNormalWorld, 0.012);
          mirrorBrushRing.quaternion.setFromUnitVectors(_upVec, _mirrorNormalWorld);
          mirrorBrushRing.scale.setScalar(propsRef.current.sculptSettings.radius);
        } else {
          mirrorBrushRing.visible = false;
        }
      };

      const onPointerDown = (e: PointerEvent) => {
        downX = e.clientX;
        downY = e.clientY;
        updatePointerNdc(e);

        if (propsRef.current.interactionMode === 'sculpt' && e.isPrimary) {
          const eng = engineRef.current;
          const selId = propsRef.current.selectedId;
          const group = eng && selId ? eng.meshMap.get(selId) : null;
          const hit = raycastSelectedMesh();
          if (
            group &&
            hit &&
            (hit.object as THREE.Mesh).isMesh &&
            hit.face &&
            !hit.object.userData.isHelper
          ) {
            isSculpting = true;
            sculptModified = false;
            orbit.enabled = false;
            _normalMatrix.getNormalMatrix(hit.object.matrixWorld);
            _hitNormalWorld.copy(hit.face.normal).applyMatrix3(_normalMatrix).normalize();
            const changed = applySculptStrokeToGroup(
              group,
              hit.point,
              _hitNormalWorld,
              propsRef.current.sculptSettings
            );
            if (changed) sculptModified = true;
            updateBrushRing(hit);
            requestRender();
          }
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        const now = performance.now();
        if (now - lastSculptMove < 16) return;
        lastSculptMove = now;

        if (propsRef.current.interactionMode !== 'sculpt') {
          if (brushRing.visible || mirrorBrushRing.visible) {
            brushRing.visible = false;
            mirrorBrushRing.visible = false;
            requestRender();
          }
          return;
        }

        updatePointerNdc(e);
        const hit = raycastSelectedMesh();
        updateBrushRing(hit);

        const eng = engineRef.current;
        const selId = propsRef.current.selectedId;
        const group = eng && selId ? eng.meshMap.get(selId) : null;
        if (
          isSculpting &&
          group &&
          hit &&
          (hit.object as THREE.Mesh).isMesh &&
          hit.face &&
          !hit.object.userData.isHelper
        ) {
          _normalMatrix.getNormalMatrix(hit.object.matrixWorld);
          _hitNormalWorld.copy(hit.face.normal).applyMatrix3(_normalMatrix).normalize();
          const changed = applySculptStrokeToGroup(
            group,
            hit.point,
            _hitNormalWorld,
            propsRef.current.sculptSettings
          );
          if (changed) sculptModified = true;
        }
        requestRender();
      };

      const onPointerUp = (e: PointerEvent) => {
        const eng = engineRef.current;
        if (!eng) return;

        if (isSculpting) {
          isSculpting = false;
          orbit.enabled = true;
          const selId = propsRef.current.selectedId;
          if (sculptModified && selId) {
            const group = eng.meshMap.get(selId);
            if (group) {
              eng.skipNextSculptRebuild = true;
              propsRef.current.onCommitSculpt(selId, extractSculptPositions(group));
              propsRef.current.onStatsChange(computeSceneStats(userRoot.children));
            }
          }
          sculptModified = false;
          requestRender();
          return;
        }

        if (gizmo.dragging) return;
        const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
        if (dist > 7) return;

        updatePointerNdc(e);

        // Edit mode vertex selection on tap
        if (propsRef.current.interactionMode === 'edit' && propsRef.current.selectedId) {
          const group = eng.meshMap.get(propsRef.current.selectedId);
          if (group) {
            const hit = raycastSelectedMesh();
            if (hit) {
              const sel = findWeldedVerticesAtPoint(group, hit.point, 0.35);
              if (sel) {
                eng.vertexSelection = sel;
                const worldPt = getVertexSelectionWorldPosition(group, sel);
                if (worldPt) {
                  vertexCursor.position.copy(worldPt);
                  vertexCursor.visible = true;
                  vertexProxy.position.copy(worldPt);
                  eng.lastProxyPos.copy(worldPt);
                  gizmo.attach(vertexProxy);
                  gizmo.setMode('translate');
                }
                propsRef.current.onVertexSelectionChange(sel.vertexIndices.length);
                requestRender();
                return;
              }
            }
            eng.vertexSelection = null;
            vertexCursor.visible = false;
            gizmo.detach();
            propsRef.current.onVertexSelectionChange(0);
            requestRender();
            return;
          }
        }

        _raycaster.setFromCamera(_pointerNdc, camera);
        const hits = _raycaster.intersectObjects(userRoot.children, true);
        if (hits.length > 0) {
          let curr: THREE.Object3D | null = hits[0].object;
          while (curr && !curr.userData.sceneObjectId) {
            curr = curr.parent;
          }
          if (curr?.userData.sceneObjectId) {
            propsRef.current.onSelectObject(curr.userData.sceneObjectId as string);
            return;
          }
        }
        if (propsRef.current.interactionMode === 'object') {
          propsRef.current.onSelectObject(null);
        }
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerup', onPointerUp);
      renderer.domElement.addEventListener('pointercancel', onPointerUp);

      const handleResize = () => {
        if (!container) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      };
      const resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(container);

      engineRef.current = {
        scene,
        camera,
        renderer,
        orbit,
        gizmo,
        userRoot,
        meshMap: new Map(),
        grid,
        axes,
        brushRing,
        mirrorBrushRing,
        vertexOverlay: null,
        vertexCursor,
        vertexProxy,
        vertexSelection: null,
        lastProxyPos: new THREE.Vector3(),
        keyLight,
        rimLight,
        hemiLight,
        isSoftwareGl,
        maxAnisotropy,
        requestRender,
        startCameraTransition,
        rebuildVertexOverlay,
        syncTransformFromGizmo: false,
        skipNextSculptRebuild: false,
      };

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
      requestRender();

      return () => {
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        resizeObserver.disconnect();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('pointercancel', onPointerUp);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

        brushGeo.dispose();
        brushMat.dispose();
        mirrorBrushMat.dispose();
        vertexCursorGeo.dispose();
        vertexCursorMat.dispose();
        gizmo.dispose();
        orbit.dispose();
        userRoot.children.forEach((child) => disposeObjectHierarchy(child));
        envTexture.dispose();
        if (recorderRef.current) {
          clearInterval(recorderRef.current.timerId);
          if (recorderRef.current.autoStopId !== null) {
            clearTimeout(recorderRef.current.autoStopId);
          }
          if (recorderRef.current.recorder.state !== 'inactive') {
            recorderRef.current.recorder.stop();
          }
          recorderRef.current = null;
        }
        renderer.dispose();
        engineRef.current = null;
      };
    }, []);

    // Sync scene objects, materials, modifiers, edit mode, and gizmos
    useEffect(() => {
      const engine = engineRef.current;
      if (!engine) return;

      if (engine.syncTransformFromGizmo) {
        engine.syncTransformFromGizmo = false;
        objects.forEach((obj) => {
          const group = engine.meshMap.get(obj.id);
          if (group) group.visible = obj.visible;
        });
        const selObj = selectedId ? engine.meshMap.get(selectedId) : null;
        onStatsChange(computeSceneStats(engine.userRoot.children, selObj));
        engine.requestRender();
        return;
      }

      const activeIds = new Set(objects.map((o) => o.id));
      for (const [id, existing] of engine.meshMap.entries()) {
        if (!activeIds.has(id)) {
          if (engine.gizmo.object === existing) {
            engine.gizmo.detach();
          }
          engine.userRoot.remove(existing);
          disposeObjectHierarchy(existing);
          engine.meshMap.delete(id);
        }
      }

      objects.forEach((objData) => {
        const isSelected = objData.id === selectedId;
        const sig = JSON.stringify({
          primitive: objData.primitive,
          importedAssetKey: objData.importedAssetKey,
          material: objData.material,
          modifiers: objData.modifiers,
          shadingMode,
          isSelected,
        });

        let group = engine.meshMap.get(objData.id);
        const sculptSig = objData.sculptPositions
          ? `${Object.keys(objData.sculptPositions).length}:${Object.values(objData.sculptPositions)[0]?.[0] ?? 0}`
          : 'none';
        const fullSig = `${sig}|${sculptSig}`;

        if (!group || group.userData.buildSig !== fullSig) {
          if (group && engine.skipNextSculptRebuild && isSelected) {
            group.userData.buildSig = fullSig;
            engine.skipNextSculptRebuild = false;
          } else {
            const wasAttached = group && engine.gizmo.object === group;
            if (group) {
              if (wasAttached) engine.gizmo.detach();
              engine.userRoot.remove(group);
              disposeObjectHierarchy(group);
            }

            const { primary, accent } = createObjectMaterials(
              objData.material,
              shadingMode,
              isSelected,
              engine.isSoftwareGl,
              engine.maxAnisotropy
            );
            group = buildProceduralObjectGroup(
              objData.primitive,
              primary,
              accent,
              objData.modifiers,
              engine.maxAnisotropy,
              objData.material,
              objData.importedAssetKey,
              objData.sculptPositions
            );
            group.name = objData.name;
            group.userData.sceneObjectId = objData.id;
            group.userData.buildSig = fullSig;
            engine.userRoot.add(group);
            engine.meshMap.set(objData.id, group);
            if (wasAttached) {
              engine.gizmo.attach(group);
            }
          }
        }

        group.visible = objData.visible;
        if (!timeline.playing && (objData.primitive === 'cow' || objData.primitive === 'police_car')) {
          applySubPartAnimation(group, timeline.currentFrame);
        }
        // Apply animated keyframe state if scrubbing/playing and keyframes exist
        if (objData.keyframes && objData.keyframes.length > 0) {
          if (timeline.playing) {
            return;
          }
          if (timeline.currentFrame > 1) {
            const evalResult = evaluateKeyframesAtFrame(
              objData.keyframes,
              timeline.currentFrame,
              timeline.easing ?? 'smooth'
            );
            if (evalResult) {
              group.position.set(...evalResult.position);
              const rad = THREE.MathUtils.degToRad;
              group.rotation.set(
                rad(evalResult.rotation[0]),
                rad(evalResult.rotation[1]),
                rad(evalResult.rotation[2])
              );
              group.scale.set(...evalResult.scale);
              return;
            }
          }
        }

        group.position.set(...objData.position);
        const rad = THREE.MathUtils.degToRad;
        group.rotation.set(
          rad(objData.rotation[0]),
          rad(objData.rotation[1]),
          rad(objData.rotation[2])
        );
        group.scale.set(...objData.scale);
      });

      const targetGroup = selectedId ? engine.meshMap.get(selectedId) : undefined;
      if (interactionMode === 'edit') {
        if (engine.gizmo.object !== engine.vertexProxy) {
          engine.gizmo.detach();
          engine.vertexSelection = null;
          engine.vertexCursor.visible = false;
          onVertexSelectionChange(0);
        }
        engine.rebuildVertexOverlay();
      } else {
        engine.vertexSelection = null;
        engine.vertexCursor.visible = false;
        engine.rebuildVertexOverlay();

        if (
          targetGroup &&
          targetGroup.visible &&
          interactionMode === 'object' &&
          transformMode !== 'select' &&
          !timeline.playing
        ) {
          if (engine.gizmo.object !== targetGroup) {
            engine.gizmo.attach(targetGroup);
          }
          engine.gizmo.setMode(transformMode);
          engine.gizmo.setSpace(transformSpace);
          engine.gizmo.setTranslationSnap(snapEnabled ? 0.25 : null);
          engine.gizmo.setRotationSnap(snapEnabled ? THREE.MathUtils.degToRad(15) : null);
          engine.gizmo.setScaleSnap(snapEnabled ? 0.1 : null);
        } else {
          engine.gizmo.detach();
        }
      }

      if (interactionMode !== 'sculpt') {
        engine.brushRing.visible = false;
        engine.mirrorBrushRing.visible = false;
      }

      onStatsChange(computeSceneStats(engine.userRoot.children, targetGroup));
      engine.requestRender();
    }, [
      objects,
      selectedId,
      interactionMode,
      shadingMode,
      transformMode,
      transformSpace,
      snapEnabled,
      timeline.currentFrame,
      timeline.playing,
      timeline.easing,
      onStatsChange,
      onVertexSelectionChange,
    ]);

    // Sync world, lighting, camera FOV & exposure
    useEffect(() => {
      const engine = engineRef.current;
      if (!engine) return;

      const bgHex = BG_TONES[world.bgTone];
      engine.scene.background = new THREE.Color(bgHex);
      engine.scene.fog = new THREE.FogExp2(bgHex, 0.018);

      engine.renderer.toneMappingExposure = world.exposure;
      if (engine.camera.fov !== world.fov) {
        engine.camera.fov = world.fov;
        engine.camera.updateProjectionMatrix();
      }

      const rig = LIGHTING_RIG_PRESETS[world.lightingPreset];
      engine.keyLight.color.set(rig.keyColor);
      engine.keyLight.intensity = world.keyIntensity;
      engine.rimLight.color.set(rig.rimColor);
      engine.rimLight.intensity = world.rimIntensity;
      engine.hemiLight.color.set(rig.skyColor);
      engine.hemiLight.groundColor.set(rig.groundColor);

      engine.grid.visible = world.showGrid;
      engine.axes.visible = world.showAxes;
      if (!world.turntableSpin) {
        engine.userRoot.rotation.y = 0;
      }
      engine.requestRender();
    }, [world]);

    useImperativeHandle(ref, () => ({
      setCameraPreset: (preset) => {
        const engine = engineRef.current;
        if (!engine) return;
        if (preset === 'frame') {
          const targetObj = selectedId ? engine.meshMap.get(selectedId) : engine.userRoot;
          if (targetObj) {
            _box.setFromObject(targetObj);
            if (!_box.isEmpty()) {
              _box.getCenter(_center);
              _box.getSize(_size);
              const maxDim = Math.max(_size.x, _size.y, _size.z, 1.5);
              engine.startCameraTransition(
                new THREE.Vector3(
                  _center.x + maxDim * 1.45,
                  _center.y + maxDim * 1.05,
                  _center.z + maxDim * 1.65
                ),
                _center.clone()
              );
              return;
            }
          }
        }
        const hasWideTrack = propsRef.current.objects.some((o) => o.primitive === 'highway');
        const look = new THREE.Vector3(0, hasWideTrack ? 0.45 : 0.75, 0);
        if (preset === 'front') {
          engine.startCameraTransition(
            new THREE.Vector3(0, hasWideTrack ? 2.2 : 0.9, hasWideTrack ? 12.2 : 6.8),
            look
          );
        } else if (preset === 'right') {
          engine.startCameraTransition(
            new THREE.Vector3(hasWideTrack ? 12.8 : 6.8, hasWideTrack ? 2.2 : 0.9, 0),
            look
          );
        } else if (preset === 'top') {
          engine.startCameraTransition(
            new THREE.Vector3(0, hasWideTrack ? 13.5 : 8.2, 0.05),
            new THREE.Vector3(0, 0, 0)
          );
        } else {
          engine.startCameraTransition(
            new THREE.Vector3(hasWideTrack ? 7.6 : 4.8, hasWideTrack ? 5.8 : 3.6, hasWideTrack ? 10.6 : 5.8),
            look
          );
        }
      },
      exportPNG: () => {
        const engine = engineRef.current;
        if (!engine) return;
        const gizmoHelper = engine.gizmo.getHelper();
        const prevGizmoVis = gizmoHelper.visible;
        const prevBrushVis = engine.brushRing.visible;
        const prevCursorVis = engine.vertexCursor.visible;
        const prevOverlayVis = engine.vertexOverlay?.visible ?? false;
        const hiddenHelpers: THREE.Object3D[] = [];

        gizmoHelper.visible = false;
        engine.brushRing.visible = false;
        engine.vertexCursor.visible = false;
        if (engine.vertexOverlay) engine.vertexOverlay.visible = false;

        engine.userRoot.traverse((child) => {
          if (child.userData.isHelper && child.visible) {
            child.visible = false;
            hiddenHelpers.push(child);
          }
        });

        engine.renderer.render(engine.scene, engine.camera);
        const url = engine.renderer.domElement.toDataURL('image/png');

        gizmoHelper.visible = prevGizmoVis;
        engine.brushRing.visible = prevBrushVis;
        engine.vertexCursor.visible = prevCursorVis;
        if (engine.vertexOverlay) engine.vertexOverlay.visible = prevOverlayVis;
        hiddenHelpers.forEach((h) => {
          h.visible = true;
        });
        engine.requestRender();

        const a = document.createElement('a');
        a.href = url;
        a.download = 'blender-render.png';
        a.click();
      },
      capturePhoto: async (autoDownload = true) => {
        const engine = engineRef.current;
        if (!engine) return null;
        const gizmoHelper = engine.gizmo.getHelper();
        const prevGizmoVis = gizmoHelper.visible;
        const prevBrushVis = engine.brushRing.visible;
        const prevCursorVis = engine.vertexCursor.visible;
        const prevOverlayVis = engine.vertexOverlay?.visible ?? false;
        const hiddenHelpers: THREE.Object3D[] = [];

        gizmoHelper.visible = false;
        engine.brushRing.visible = false;
        engine.vertexCursor.visible = false;
        if (engine.vertexOverlay) engine.vertexOverlay.visible = false;
        engine.userRoot.traverse((child) => {
          if (child.userData.isHelper && child.visible) {
            child.visible = false;
            hiddenHelpers.push(child);
          }
        });

        engine.renderer.render(engine.scene, engine.camera);

        const blob = await new Promise<Blob | null>((resolve) =>
          engine.renderer.domElement.toBlob((b) => resolve(b), 'image/png')
        );

        gizmoHelper.visible = prevGizmoVis;
        engine.brushRing.visible = prevBrushVis;
        engine.vertexCursor.visible = prevCursorVis;
        if (engine.vertexOverlay) engine.vertexOverlay.visible = prevOverlayVis;
        hiddenHelpers.forEach((h) => {
          h.visible = true;
        });
        engine.requestRender();

        if (!blob) return null;
        const url = URL.createObjectURL(blob);
        const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const item: CapturedMediaItem = {
          id: `photo-${Date.now()}`,
          kind: 'photo',
          title: `Studio Photo ${ts.slice(11)}`,
          url,
          blob,
          mimeType: 'image/png',
          sizeBytes: blob.size,
          createdAt: Date.now(),
        };
        if (autoDownload) {
          const a = document.createElement('a');
          a.href = url;
          a.download = `blender-photo-${ts}.png`;
          a.click();
        }
        propsRef.current.onMediaCaptured?.(item);
        return item;
      },
      startVideoRecording: (mode) => {
        const engine = engineRef.current;
        if (!engine || recorderRef.current) return false;
        const canvas = engine.renderer.domElement as HTMLCanvasElement & {
          captureStream?: (frameRate?: number) => MediaStream;
        };
        if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
          return false;
        }

        const gizmoHelper = engine.gizmo.getHelper();
        const prevGizmoVis = gizmoHelper.visible;
        const prevBrushVis = engine.brushRing.visible;
        const prevCursorVis = engine.vertexCursor.visible;
        const prevOverlayVis = engine.vertexOverlay?.visible ?? false;
        const hiddenHelpers: THREE.Object3D[] = [];

        gizmoHelper.visible = false;
        engine.brushRing.visible = false;
        engine.vertexCursor.visible = false;
        if (engine.vertexOverlay) engine.vertexOverlay.visible = false;
        engine.userRoot.traverse((child) => {
          if (child.userData.isHelper && child.visible) {
            child.visible = false;
            hiddenHelpers.push(child);
          }
        });

        const restoreVisibility = () => {
          gizmoHelper.visible = prevGizmoVis;
          engine.brushRing.visible = prevBrushVis;
          engine.vertexCursor.visible = prevCursorVis;
          if (engine.vertexOverlay) engine.vertexOverlay.visible = prevOverlayVis;
          hiddenHelpers.forEach((h) => {
            h.visible = true;
          });
          engine.requestRender();
        };

        const fps = Math.max(15, Math.min(30, propsRef.current.timeline.fps || 24));
        const stream = canvas.captureStream(fps);
        const candidates = [
          'video/mp4;codecs=avc1',
          'video/webm;codecs=vp9',
          'video/webm;codecs=vp8',
          'video/webm',
        ];
        const mimeType = candidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? 'video/webm';

        let recorder: MediaRecorder;
        try {
          recorder = new MediaRecorder(stream, {
            mimeType,
            videoBitsPerSecond: 4_500_000,
          });
        } catch {
          recorder = new MediaRecorder(stream);
        }

        const chunks: BlobPart[] = [];
        const startedAt = Date.now();
        const hasAnimatedObjects = propsRef.current.objects.some(
          (o) => o.keyframes && o.keyframes.length > 0
        );
        const autoTurntable = mode === 'animation' && !hasAnimatedObjects;

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };

        recorder.onstop = () => {
          const active = recorderRef.current;
          if (active) {
            clearInterval(active.timerId);
            if (active.autoStopId !== null) clearTimeout(active.autoStopId);
          }
          recorderRef.current = null;
          restoreVisibility();
          stream.getTracks().forEach((t) => t.stop());
          if (autoTurntable && !propsRef.current.world.turntableSpin) {
            engine.userRoot.rotation.y = 0;
          }
          if (mode === 'animation' && hasAnimatedObjects) {
            propsRef.current.onTimelinePlayingChange(false);
          }
          const durationSec = Math.max(0.5, (Date.now() - startedAt) / 1000);
          propsRef.current.onRecordingStateChange?.(false, 0);

          const finalMime = recorder.mimeType || mimeType || 'video/webm';
          const blob = new Blob(chunks, { type: finalMime });
          if (blob.size > 0) {
            const url = URL.createObjectURL(blob);
            const ext = finalMime.includes('mp4') ? 'mp4' : 'webm';
            const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
            const item: CapturedMediaItem = {
              id: `video-${Date.now()}`,
              kind: 'video',
              title: `Studio Video ${ts.slice(11)}`,
              url,
              blob,
              mimeType: finalMime,
              sizeBytes: blob.size,
              createdAt: Date.now(),
              durationSec: Number(durationSec.toFixed(1)),
            };
            const a = document.createElement('a');
            a.href = url;
            a.download = `blender-video-${ts}.${ext}`;
            a.click();
            propsRef.current.onMediaCaptured?.(item);
          }
        };

        const timerId = window.setInterval(() => {
          const elapsed = (Date.now() - startedAt) / 1000;
          propsRef.current.onRecordingStateChange?.(true, elapsed);
        }, 250);

        let autoStopId: number | null = null;
        if (mode === 'animation') {
          if (hasAnimatedObjects) {
            forcePlayheadFrameRef.current = 1;
            propsRef.current.onTimelineFrameUpdate(1);
            propsRef.current.onTimelinePlayingChange(true);
            const clipMs = Math.min(
              20_000,
              Math.max(1500, (propsRef.current.timeline.totalFrames / fps) * 1000 + 180)
            );
            autoStopId = window.setTimeout(() => {
              if (recorder.state !== 'inactive') recorder.stop();
            }, clipMs);
          } else {
            autoStopId = window.setTimeout(() => {
              if (recorder.state !== 'inactive') recorder.stop();
            }, 4100);
          }
        }

        recorderRef.current = {
          recorder,
          chunks,
          mimeType,
          startedAt,
          timerId,
          autoStopId,
          restoreVisibility,
          autoTurntable,
        };

        recorder.start(200);
        propsRef.current.onRecordingStateChange?.(true, 0);
        engine.requestRender();
        return true;
      },
      stopVideoRecording: () => {
        const active = recorderRef.current;
        if (active && active.recorder.state !== 'inactive') {
          active.recorder.stop();
        }
      },
      exportGLB: () => {
        const engine = engineRef.current;
        if (!engine) return;
        const hiddenHelpers: THREE.Object3D[] = [];
        engine.userRoot.traverse((child) => {
          if (child.userData.isHelper && child.visible) {
            child.visible = false;
            hiddenHelpers.push(child);
          }
        });
        const restoreHelpers = () => {
          hiddenHelpers.forEach((h) => {
            h.visible = true;
          });
        };

        // Build real Three.js AnimationClips from keyframed scene objects
        const fps = Math.max(6, propsRef.current.timeline.fps || 24);
        const tracks: THREE.KeyframeTrack[] = [];
        const tempQuat = new THREE.Quaternion();
        const tempEuler = new THREE.Euler();
        const degToRad = THREE.MathUtils.degToRad;

        propsRef.current.objects.forEach((objData) => {
          if (!objData.keyframes || objData.keyframes.length === 0) return;
          const group = engine.meshMap.get(objData.id);
          if (!group) return;
          const sorted = [...objData.keyframes].sort((a, b) => a.frame - b.frame);
          const times = sorted.map((k) => Number(Math.max(0, (k.frame - 1) / fps).toFixed(4)));
          const posVals: number[] = [];
          const quatVals: number[] = [];
          const scaleVals: number[] = [];

          sorted.forEach((kf) => {
            posVals.push(kf.position[0], kf.position[1], kf.position[2]);
            tempEuler.set(
              degToRad(kf.rotation[0]),
              degToRad(kf.rotation[1]),
              degToRad(kf.rotation[2]),
              'XYZ'
            );
            tempQuat.setFromEuler(tempEuler);
            quatVals.push(tempQuat.x, tempQuat.y, tempQuat.z, tempQuat.w);
            scaleVals.push(kf.scale[0], kf.scale[1], kf.scale[2]);
          });

          const nodeName = group.uuid;
          tracks.push(new THREE.VectorKeyframeTrack(`${nodeName}.position`, times, posVals));
          tracks.push(new THREE.QuaternionKeyframeTrack(`${nodeName}.quaternion`, times, quatVals));
          tracks.push(new THREE.VectorKeyframeTrack(`${nodeName}.scale`, times, scaleVals));
        });

        const animations =
          tracks.length > 0 ? [new THREE.AnimationClip('StudioAnimation', -1, tracks)] : [];

        const exporter = new GLTFExporter();
        exporter.parse(
          engine.userRoot,
          (result) => {
            restoreHelpers();
            const blob =
              result instanceof ArrayBuffer
                ? new Blob([result], { type: 'model/gltf-binary' })
                : new Blob([JSON.stringify(result)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = result instanceof ArrayBuffer ? 'blender-scene.glb' : 'blender-scene.gltf';
            a.click();
            URL.revokeObjectURL(url);
          },
          (err) => {
            restoreHelpers();
            console.error('GLB export failed:', err);
          },
          { binary: true, animations }
        );
      },
      exportOBJ: () => {
        const engine = engineRef.current;
        if (!engine) return;
        const hiddenHelpers: THREE.Object3D[] = [];
        engine.userRoot.traverse((child) => {
          if (child.userData.isHelper && child.visible) {
            child.visible = false;
            hiddenHelpers.push(child);
          }
        });
        const exporter = new OBJExporter();
        const objText = exporter.parse(engine.userRoot);
        hiddenHelpers.forEach((h) => {
          h.visible = true;
        });
        const blob = new Blob([objText], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'blender-scene.obj';
        a.click();
        URL.revokeObjectURL(url);
      },
      exportSTL: () => {
        const engine = engineRef.current;
        if (!engine) return;
        const hiddenHelpers: THREE.Object3D[] = [];
        engine.userRoot.traverse((child) => {
          if (child.userData.isHelper && child.visible) {
            child.visible = false;
            hiddenHelpers.push(child);
          }
        });
        const exporter = new STLExporter();
        const stlView = exporter.parse(engine.userRoot, { binary: true });
        hiddenHelpers.forEach((h) => {
          h.visible = true;
        });
        const bufferCopy = new Uint8Array(stlView.byteLength);
        bufferCopy.set(new Uint8Array(stlView.buffer, stlView.byteOffset, stlView.byteLength));
        const blob = new Blob([bufferCopy], { type: 'application/octet-stream' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'blender-print.stl';
        a.click();
        URL.revokeObjectURL(url);
      },
      dropSelectedToFloor: () => {
        const engine = engineRef.current;
        if (!engine || !selectedId) return;
        const group = engine.meshMap.get(selectedId);
        if (!group) return;
        group.updateMatrixWorld(true);
        _box.setFromObject(group);
        if (!isFinite(_box.min.y)) return;
        const newY = Number((group.position.y - _box.min.y).toFixed(2));
        group.position.y = newY;
        const deg = THREE.MathUtils.radToDeg;
        propsRef.current.onTransformObject(
          selectedId,
          [
            Number(group.position.x.toFixed(2)),
            newY,
            Number(group.position.z.toFixed(2)),
          ],
          [
            Number(deg(group.rotation.x).toFixed(1)),
            Number(deg(group.rotation.y).toFixed(1)),
            Number(deg(group.rotation.z).toFixed(1)),
          ],
          [
            Number(group.scale.x.toFixed(2)),
            Number(group.scale.y.toFixed(2)),
            Number(group.scale.z.toFixed(2)),
          ],
          true
        );
        engine.requestRender();
      },
      runEditOperation: (op, amount) => {
        const engine = engineRef.current;
        if (!engine || !selectedId) return;
        const group = engine.meshMap.get(selectedId);
        if (!group) return;
        applyMeshEditOperation(group, op, amount, engine.vertexSelection);
        engine.skipNextSculptRebuild = true;
        engine.rebuildVertexOverlay();
        if (engine.vertexSelection) {
          const wp = getVertexSelectionWorldPosition(group, engine.vertexSelection);
          if (wp) {
            engine.vertexCursor.position.copy(wp);
            engine.vertexProxy.position.copy(wp);
            engine.lastProxyPos.copy(wp);
          }
        }
        propsRef.current.onCommitSculpt(selectedId, extractSculptPositions(group));
        propsRef.current.onStatsChange(computeSceneStats(engine.userRoot.children));
        engine.requestRender();
      },
      clearVertexSelection: () => {
        const engine = engineRef.current;
        if (!engine) return;
        engine.vertexSelection = null;
        engine.vertexCursor.visible = false;
        if (engine.gizmo.object === engine.vertexProxy) {
          engine.gizmo.detach();
        }
        onVertexSelectionChange(0);
        engine.requestRender();
      },
    }));

    return (
      <div className="relative w-full h-full overflow-hidden bg-[#18181b]">
        <div ref={mountRef} className="w-full h-full" />
        {contextLost && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#18181b] p-6 text-center">
            <p className="text-base font-semibold text-zinc-100">WebGL Viewport Suspended</p>
            <p className="mt-2 max-w-xs text-sm text-zinc-400">
              Your Android GPU paused the 3D context to save memory. Tap below to restore.
            </p>
            <button
              type="button"
              onClick={() => setContextLost(false)}
              className="mt-4 min-h-[44px] rounded-xl bg-[#e87d0d] px-5 py-2.5 text-sm font-semibold text-zinc-950"
            >
              Restore Viewport
            </button>
          </div>
        )}
      </div>
    );
  }
);

ViewportCanvas.displayName = 'ViewportCanvas';
