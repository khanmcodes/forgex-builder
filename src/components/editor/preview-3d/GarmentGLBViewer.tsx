"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Canvas, useThree } from "@react-three/fiber";
import {
  Bounds,
  ContactShadows,
  OrbitControls,
  useBounds,
  useGLTF,
} from "@react-three/drei";
import * as THREE from "three";
import type { ComponentRef } from "react";
import { cn } from "@/lib/cn";
import { adjustFabricColor, hexForThreeColor } from "@/lib/fabricColor";
import type { FabricGradient } from "@/lib/fabricGradient";
import {
  clearMeshVertexColors,
  computeFabricHeightBounds,
  paintMeshWorldYGradient,
} from "@/lib/fabricGradientMesh";
import {
  PREVIEW_BOUNDS_MARGIN,
  PREVIEW_CAMERA,
  PREVIEW_ORBIT,
  PREVIEW_TARGET_HEIGHT,
  PREVIEW_VIEW_AZIMUTH,
  type GarmentPreviewView,
} from "@/lib/garmentPreview";
import {
  createWashRoughnessTexture,
  getFabricWashEffect,
} from "@/lib/fabricWash";
import {
  classifyGarmentMesh,
  materialRoughness,
  type PreviewSceneState,
} from "@/lib/previewSceneSettings";
import {
  findStitchMeshes,
  getThreadMaterialProps,
  stitchPresetId,
} from "@/lib/stitchPresets";
import { StudioLighting } from "./StudioLighting";
import type { PrintLayer } from "@/lib/designDocument";
import { composeGarmentTexture } from "@/lib/composeGarmentTexture";
import {
  findShirtMesh,
  GarmentShirtDecals,
} from "./GarmentShirtDecals";

type OrbitControlsHandle = ComponentRef<typeof OrbitControls>;

export type GarmentGLBViewerProps = {
  className?: string;
  glbUrl: string;
  fabricColor: string;
  colorMode: "solid" | "gradient";
  fabricGradient: FabricGradient;
  hangerColor: string;
  labelColor: string;
  showHanger: boolean;
  previewView: GarmentPreviewView;
  view360: boolean;
  resetToken: number;
  studioBackdrop: boolean;
  previewScene: PreviewSceneState;
  layers: PrintLayer[];
  patternSide: "outside" | "inside";
  modelId: string;
};

export function GarmentGLBViewer(props: GarmentGLBViewerProps) {
  return (
    <div className={cn("pointer-events-auto bg-transparent", props.className)}>
      <Canvas
        className="h-full w-full !bg-transparent"
        style={{ background: "transparent" }}
        shadows
        camera={{
          fov: PREVIEW_CAMERA.fov,
          position: PREVIEW_CAMERA.position,
          near: 0.01,
          far: 200,
        }}
        gl={{
          antialias: true,
          alpha: true,
          premultipliedAlpha: false,
        }}
        dpr={[1, 2]}
        onCreated={({ gl, scene }) => {
          gl.setClearColor(0x000000, 0);
          scene.background = null;
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.05;
        }}
      >
        <StudioLighting
          studioHdri={props.previewScene.studioHdri}
          hdriIntensity={props.previewScene.hdriIntensity}
          hdriRotation={props.previewScene.hdriRotation}
          keyLightSide={props.previewScene.keyLightSide}
          keyLightHeight={props.previewScene.keyLightHeight}
          keyLightPower={props.previewScene.keyLightPower}
          foldShadows={props.previewScene.foldShadows}
        />
        <Suspense fallback={null}>
          <GarmentScene {...props} />
        </Suspense>
      </Canvas>
    </div>
  );
}

function GarmentScene({
  glbUrl,
  fabricColor,
  colorMode,
  fabricGradient,
  hangerColor,
  labelColor,
  showHanger,
  previewView,
  view360,
  resetToken,
  studioBackdrop,
  previewScene,
  layers,
  patternSide,
  modelId,
}: GarmentGLBViewerProps) {
  const controlsRef = useRef<OrbitControlsHandle>(null);
  const [controlsEnabled, setControlsEnabled] = useState(true);
  const [shirtMesh, setShirtMesh] = useState<THREE.Mesh | null>(null);

  useEffect(() => {
    useGLTF.preload(glbUrl);
  }, [glbUrl]);

  const onDraggingChange = useCallback((dragging: boolean) => {
    setControlsEnabled(!dragging);
  }, []);

  return (
    <>
      <Bounds margin={PREVIEW_BOUNDS_MARGIN}>
        <GarmentModel
          url={glbUrl}
          fabricColor={fabricColor}
          colorMode={colorMode}
          fabricGradient={fabricGradient}
          hangerColor={hangerColor}
          labelColor={labelColor}
          showHanger={showHanger}
          showLabel={previewScene.neckLabel}
          previewScene={previewScene}
          modelId={modelId}
          onShirtMesh={setShirtMesh}
        />
        <FramingDirector
          glbUrl={glbUrl}
          resetToken={resetToken}
          controlsRef={controlsRef}
        />
      </Bounds>
      {/* Decals outside Bounds so projector meshes cannot break camera fit. */}
      {shirtMesh && (
        <GarmentShirtDecals
          shirtMesh={shirtMesh}
          layers={layers}
          patternSide={patternSide}
          onDraggingChange={onDraggingChange}
        />
      )}
      {studioBackdrop && previewScene.backdropShadow && (
        <ContactShadows
          position={[0, -PREVIEW_TARGET_HEIGHT / 2 - 0.06, 0]}
          opacity={0.45}
          scale={6}
          blur={2.8}
          far={4}
          color="#000000"
        />
      )}
      <OrbitControls
        ref={controlsRef}
        enabled={controlsEnabled}
        enablePan={false}
        minDistance={PREVIEW_ORBIT.minDistance}
        maxDistance={PREVIEW_ORBIT.maxDistance}
        minPolarAngle={Math.PI / 4}
        maxPolarAngle={Math.PI / 1.55}
        autoRotate={view360 && controlsEnabled}
        autoRotateSpeed={1.1}
        makeDefault
      />
      <CameraDirector
        controlsRef={controlsRef}
        previewView={previewView}
        view360={view360}
      />
    </>
  );
}

function GarmentModel({
  url,
  fabricColor,
  colorMode,
  fabricGradient,
  hangerColor,
  labelColor,
  showHanger,
  showLabel,
  previewScene,
  modelId,
  onShirtMesh,
}: {
  url: string;
  fabricColor: string;
  colorMode: "solid" | "gradient";
  fabricGradient: FabricGradient;
  hangerColor: string;
  labelColor: string;
  showHanger: boolean;
  showLabel: boolean;
  previewScene: PreviewSceneState;
  modelId: string;
  onShirtMesh?: (mesh: THREE.Mesh | null) => void;
}) {
  void modelId;
  const { scene } = useGLTF(url);
  const [fabricTexture, setFabricTexture] = useState<THREE.CanvasTexture | null>(
    null,
  );
  const fabricTextureRef = useRef<THREE.CanvasTexture | null>(null);
  const washRoughRef = useRef<THREE.DataTexture | null>(null);

  const root = useMemo(() => {
    const clone = scene.clone(true);
    centerAndScaleGarment(clone, PREVIEW_TARGET_HEIGHT);
    return clone;
  }, [scene]);

  const shirtMesh = useMemo(() => findShirtMesh(root), [root]);

  useEffect(() => {
    onShirtMesh?.(shirtMesh);
    return () => onShirtMesh?.(null);
  }, [shirtMesh, onShirtMesh]);

  // Composite fabric + wash + stitch into UV canvas (prints use Decals).
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const source = await composeGarmentTexture({
        fabricColor,
        colorMode,
        fabricGradient,
        fabricBrightness: previewScene.fabricBrightness,
        fabricContrast: previewScene.fabricContrast,
        wash: previewScene.wash,
        washStrength: previewScene.washStrength,
        washSpotSize: previewScene.washSpotSize,
        stitchType: previewScene.stitchType,
        threadColor: previewScene.threadColor,
        stitchIntensity: previewScene.stitchIntensity,
        bakePrints: false,
      });
      if (cancelled || !source) return;

      const snapshot = document.createElement("canvas");
      snapshot.width = source.width;
      snapshot.height = source.height;
      const sctx = snapshot.getContext("2d");
      if (!sctx) return;
      sctx.drawImage(source, 0, 0);

      const tex = new THREE.CanvasTexture(snapshot);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.flipY = false;
      tex.anisotropy = 8;
      tex.needsUpdate = true;

      fabricTextureRef.current?.dispose();
      fabricTextureRef.current = tex;
      setFabricTexture(tex);

      washRoughRef.current?.dispose();
      washRoughRef.current = createWashRoughnessTexture(
        previewScene.wash,
        previewScene.washStrength,
      );
    }, 60);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    fabricColor,
    colorMode,
    fabricGradient,
    previewScene.fabricBrightness,
    previewScene.fabricContrast,
    previewScene.wash,
    previewScene.washStrength,
    previewScene.washSpotSize,
    previewScene.stitchType,
    previewScene.threadColor,
    previewScene.stitchIntensity,
  ]);

  useEffect(() => {
    return () => {
      fabricTextureRef.current?.dispose();
      washRoughRef.current?.dispose();
    };
  }, []);

  useLayoutEffect(() => {
    const washEffectRaw = getFabricWashEffect(previewScene.wash);
    const washStrength = previewScene.washStrength / 100;
    const washEffect = {
      roughnessAdd: washEffectRaw.roughnessAdd * washStrength,
      metalnessAdd: washEffectRaw.metalnessAdd * washStrength,
      bumpScaleMul: 1 + (washEffectRaw.bumpScaleMul - 1) * washStrength,
      brightnessMul: 1 + (washEffectRaw.brightnessMul - 1) * washStrength,
      contrastMul: 1 + (washEffectRaw.contrastMul - 1) * washStrength,
      envMapIntensity:
        1.1 + (washEffectRaw.envMapIntensity - 1.1) * washStrength,
      sheen: washEffectRaw.sheen,
      sheenRoughness: washEffectRaw.sheenRoughness,
      sheenColorMul: washEffectRaw.sheenColorMul,
      normalScale: washEffectRaw.normalScale,
    };
    const fabricBrightness =
      previewScene.fabricBrightness * washEffect.brightnessMul;
    const fabricContrast = previewScene.fabricContrast * washEffect.contrastMul;
    const baseFabric = adjustFabricColor(
      fabricColor,
      fabricBrightness,
      fabricContrast,
    );
    const fabricMain = new THREE.Color(hexForThreeColor(baseFabric));
    // When color is baked into the canvas map, keep material.color white.
    const useMap = fabricTexture != null;
    const useGradient = colorMode === "gradient" && !useMap;
    const gradientBounds = useGradient
      ? computeFabricHeightBounds(root, (mesh) => {
          return classifyGarmentMesh(mesh.name) === "fabric";
        })
      : null;
    const hanger = new THREE.Color(hexForThreeColor(hangerColor, "#F5F5F5"));
    const label = new THREE.Color(hexForThreeColor(labelColor, "#FFFFFF"));
    const roughness = materialRoughness(
      previewScene.material,
      previewScene.wash,
      previewScene.fabricWrinkles ? previewScene.wrinkles : 0,
    );
    const knitFactor = previewScene.knitSize / 3;
    const baseBump =
      (previewScene.fabricWrinkles
        ? previewScene.texture * 0.35
        : previewScene.texture * 0.08) * knitFactor;
    const bumpScale = baseBump * washEffect.bumpScaleMul;
    const metalness = Math.min(1, washEffect.metalnessAdd);

    const stitchMeshes = findStitchMeshes(root);
    const activeStitch = stitchPresetId(previewScene.stitchType);
    const threadProps = getThreadMaterialProps(
      previewScene.threadFinish,
      previewScene.threadColor,
    );
    const threadColor = new THREE.Color(
      hexForThreeColor(previewScene.threadColor, "#E8E8E8"),
    );

    // Toggle real stitch meshes when present; otherwise texture overlay is used.
    const stitchIds = ["flatlock", "overlock", "coverstitch"] as const;
    for (const id of stitchIds) {
      const mesh = stitchMeshes[id];
      if (!mesh) continue;
      mesh.visible = activeStitch === id;
      ensureMeshPhysicalMaterial(mesh);
      applyMeshMaterial(mesh, threadColor, {
        roughness: threadProps.roughness,
        metalness: threadProps.metalness,
        bumpScale: 0.01,
        sheen: threadProps.sheen,
        sheenRoughness: threadProps.sheenRoughness,
        sheenColor: threadProps.sheenColor,
        map: null,
      });
    }

    const sheenColor = fabricMain.clone().multiplyScalar(washEffect.sheenColorMul);

    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      // Print decals are portaled onto the shirt — never restyle them as fabric.
      if (
        object.userData?.isPrintDecal ||
        object.name.startsWith("print-decal-")
      ) {
        return;
      }
      const role = classifyGarmentMesh(object.name);
      const nameLower = object.name.toLowerCase();
      if (
        nameLower.includes("stitch_") ||
        nameLower.includes("flatlock") ||
        nameLower.includes("overlock") ||
        nameLower.includes("coverstitch")
      ) {
        return;
      }

      if (role === "hanger") {
        object.visible = showHanger;
        ensureMeshPhysicalMaterial(object);
        applyMeshMaterial(object, hanger, {
          roughness: 0.35,
          metalness: 0.85,
          bumpScale: 0,
          sheen: 0,
          sheenRoughness: 1,
          sheenColor: hanger,
          map: null,
        });
        return;
      }

      if (role === "label") {
        object.visible = showLabel;
        ensureMeshPhysicalMaterial(object);
        const labelScale =
          previewScene.labelShape === "Large woven" ? 1.35 : 1;
        object.scale.setScalar(labelScale);
        const labelGloss =
          previewScene.labelShape === "Printed" ||
          previewScene.labelShape === "Heat transfer"
            ? 0.55
            : 0.92;
        applyMeshMaterial(object, label, {
          roughness: labelGloss,
          metalness: previewScene.labelShape === "Heat transfer" ? 0.12 : 0,
          bumpScale: 0.02,
          sheen: 0.05,
          sheenRoughness: 0.8,
          sheenColor: label,
          map: null,
        });
        return;
      }

      object.visible = true;
      ensureMeshPhysicalMaterial(object);
      if (useGradient && gradientBounds) {
        paintMeshWorldYGradient(
          object,
          fabricGradient,
          gradientBounds,
          fabricBrightness,
          fabricContrast,
        );
      } else {
        clearMeshVertexColors(object);
      }

      const isExteriorShirt = nameLower === "shirt";
      const mapForMesh =
        useMap && (isExteriorShirt || nameLower === "interior")
          ? fabricTexture
          : useMap && role === "fabric"
            ? fabricTexture
            : null;

      applyMeshMaterial(object, useMap ? new THREE.Color(0xffffff) : fabricMain, {
        roughness,
        metalness,
        bumpScale,
        vertexColors: useGradient && !!gradientBounds && !mapForMesh,
        envMapIntensity: washEffect.envMapIntensity,
        map: mapForMesh,
        // Do not strip existing maps — only assign our composed fabric map.
        roughnessMap: washRoughRef.current,
        sheen: washEffect.sheen,
        sheenRoughness: washEffect.sheenRoughness,
        sheenColor,
        normalScale: washEffect.normalScale * (0.4 + previewScene.texture * 0.8),
      });
    });
  }, [
    root,
    fabricColor,
    colorMode,
    fabricGradient,
    hangerColor,
    labelColor,
    showHanger,
    showLabel,
    previewScene,
    fabricTexture,
  ]);

  return <primitive object={root} />;
}

function centerAndScaleGarment(root: THREE.Object3D, targetHeight: number) {
  const box = new THREE.Box3().setFromObject(root);
  if (box.isEmpty()) return;

  const center = box.getCenter(new THREE.Vector3());
  root.position.sub(center);

  const size = box.getSize(new THREE.Vector3());
  const height = Math.max(size.y, 1e-4);
  root.scale.multiplyScalar(targetHeight / height);
}

function ensureMeshPhysicalMaterial(mesh: THREE.Mesh) {
  const convert = (material: THREE.Material | undefined) => {
    if (!material) {
      return new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.85,
        metalness: 0,
      });
    }
    if (material instanceof THREE.MeshPhysicalMaterial) return material;
    const color =
      "color" in material && (material as THREE.MeshStandardMaterial).color
        ? (material as THREE.MeshStandardMaterial).color.clone()
        : new THREE.Color(0xffffff);
    const next = new THREE.MeshPhysicalMaterial({
      color,
      roughness:
        "roughness" in material
          ? (material as THREE.MeshStandardMaterial).roughness
          : 0.85,
      metalness: 0,
      map: "map" in material ? (material as THREE.MeshStandardMaterial).map : null,
    });
    material.dispose();
    return next;
  };

  if (Array.isArray(mesh.material)) {
    mesh.material = mesh.material.map((m) => convert(m));
    return;
  }
  mesh.material = convert(mesh.material);
}

function applyMeshMaterial(
  mesh: THREE.Mesh,
  color: THREE.Color,
  opts: {
    roughness: number;
    metalness: number;
    bumpScale: number;
    vertexColors?: boolean;
    envMapIntensity?: number;
    map?: THREE.Texture | null;
    roughnessMap?: THREE.Texture | null;
    sheen?: number;
    sheenRoughness?: number;
    sheenColor?: THREE.Color;
    normalScale?: number;
  },
) {
  const materials = Array.isArray(mesh.material)
    ? mesh.material
    : [mesh.material];

  for (const material of materials) {
    if (!material) continue;
    if (material instanceof THREE.MeshPhysicalMaterial) {
      // Prefer keeping / assigning composed map; never force-null artist maps
      // unless we intentionally replace with the UV canvas.
      if (opts.map !== undefined) {
        material.map = opts.map;
      }
      if (opts.roughnessMap !== undefined) {
        material.roughnessMap = opts.roughnessMap;
      }
      material.vertexColors = !!opts.vertexColors && !opts.map;
      if (opts.map || opts.vertexColors) {
        material.color.set(0xffffff);
      } else {
        material.color.copy(color);
      }
      material.roughness = opts.roughness;
      material.metalness = opts.metalness;
      material.envMapIntensity = opts.envMapIntensity ?? 1.1;
      material.sheen = opts.sheen ?? 0.18;
      material.sheenRoughness = opts.sheenRoughness ?? 0.72;
      if (opts.sheenColor) material.sheenColor.copy(opts.sheenColor);
      if (material.bumpScale !== undefined) {
        material.bumpScale = opts.bumpScale;
      }
      if (opts.normalScale != null) {
        material.normalScale.set(opts.normalScale, opts.normalScale);
      }
      material.needsUpdate = true;
    } else if ("color" in material) {
      (material as THREE.MeshStandardMaterial).color.copy(color);
      material.needsUpdate = true;
    }
  }
}

function FramingDirector({
  glbUrl,
  resetToken,
  controlsRef,
}: {
  glbUrl: string;
  resetToken: number;
  controlsRef: React.RefObject<OrbitControlsHandle | null>;
}) {
  const bounds = useBounds();
  const size = useThree((s) => s.size);
  const camera = useThree((s) => s.camera);

  useEffect(() => {
    let cancelled = false;
    let innerFrame = 0;
    const outerFrame = requestAnimationFrame(() => {
      if (cancelled) return;
      try {
        bounds.refresh().fit();
      } catch {
        // Bounds can throw if the target is empty during remounts.
      }
      innerFrame = requestAnimationFrame(() => {
        if (cancelled) return;
        try {
          bounds.refresh().fit();
        } catch {
          /* ignore */
        }
        const controls = controlsRef.current;
        if (controls) {
          controls.target.set(0, 0, 0);
          controls.setAzimuthalAngle(PREVIEW_VIEW_AZIMUTH.front);
          controls.setPolarAngle(PREVIEW_CAMERA.polar);
          // Fallback distance if Bounds.fit left the camera in a bad state.
          let dist = controls.getDistance();
          if (!Number.isFinite(dist) || dist < 1.5 || dist > 20) {
            dist = 4.2;
            camera.position.set(0, 0.15, dist);
            camera.lookAt(controls.target);
          }
          controls.update();
        }
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(outerFrame);
      cancelAnimationFrame(innerFrame);
    };
  }, [
    bounds,
    camera,
    controlsRef,
    glbUrl,
    resetToken,
    size.width,
    size.height,
  ]);

  return null;
}

function CameraDirector({
  controlsRef,
  previewView,
  view360,
}: {
  controlsRef: React.RefObject<OrbitControlsHandle | null>;
  previewView: GarmentPreviewView;
  view360: boolean;
}) {
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls || view360) return;

    controls.setAzimuthalAngle(PREVIEW_VIEW_AZIMUTH[previewView]);
    controls.setPolarAngle(PREVIEW_CAMERA.polar);
    controls.update();
  }, [controlsRef, previewView, view360]);

  return null;
}
