"use client";

import {
  Suspense,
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
  pieceColorsAreUniform,
  type PieceColors,
} from "@/lib/pieceColors";
import {
  auditGarmentMeshes,
  detachMeshMaterials,
  garmentHasDedicatedPieceMeshes,
  resolveMeshPieceId,
} from "@/lib/garmentMeshRegistry";
import {
  resolveMeshFabricTint,
} from "@/lib/garmentPieceMaterials";
import {
  clearMeshVertexColors,
  computeFabricHeightBounds,
  paintMeshWorldYGradient,
} from "@/lib/fabricGradientMesh";
import {
  PREVIEW_BOUNDS_MARGIN,
  PREVIEW_CAMERA,
  turntableDistance,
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
import type { CustomizePanel } from "@/lib/uvConfigurator/types";
import { buildPieceUvMaskCanvas } from "@/lib/garmentPieceUvMask";
import { composeGarmentTexture } from "@/lib/composeGarmentTexture";
import { getUvModelConfigForGlb } from "@/lib/uvConfigurator/modelConfig";
import { UvDesignTextureComposer } from "./uvConfigurator/UvDesignTextureComposer";
import type { SleeveUvMasks } from "@/lib/sleeveUvPrint";
import {
  findShirtMesh,
  GarmentShirtDecals,
} from "./GarmentShirtDecals";
import { paintInteriorFabric } from "@/lib/uvConfigurator/interiorFabric";
import { calibrateBodyUvs } from "@/lib/uvConfigurator/calibrateBodyUvs";
import { calibrateSleeveUvs } from "@/lib/uvConfigurator/calibrateSleeveUvs";
import { registerPreviewExport } from "@/lib/previewExportBridge";

type OrbitControlsHandle = ComponentRef<typeof OrbitControls>;

export type GarmentGLBViewerProps = {
  className?: string;
  glbUrl: string;
  fabricColor: string;
  pieceColors: PieceColors;
  colorMode: "solid" | "gradient";
  fabricGradient: FabricGradient;
  labelColor: string;
  previewView: GarmentPreviewView;
  view360: boolean;
  resetToken: number;
  studioBackdrop: boolean;
  previewScene: PreviewSceneState;
  layers: PrintLayer[];
  patternSide: "outside" | "inside";
  modelId: string;
  uvCustomizePanels?: CustomizePanel[] | null;
};

export function GarmentGLBViewer(props: GarmentGLBViewerProps) {
  const uvModelConfig = useMemo(
    () => getUvModelConfigForGlb(props.glbUrl),
    [props.glbUrl],
  );
  return (
    <div className={cn("pointer-events-auto cursor-grab bg-transparent active:cursor-grabbing", props.className)}>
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
          // Neutral keeps fabric colours true; ACES shifts hue and crushes darks.
          gl.toneMapping = THREE.NeutralToneMapping;
          gl.toneMappingExposure = 1.05;
        }}
      >
        <StudioLighting
          studioHdri={props.previewScene.studioHdri}
          hdriPreset={props.previewScene.hdriPreset}
          hdriIntensity={props.previewScene.hdriIntensity}
          hdriRotation={props.previewScene.hdriRotation}
          keyLightSide={props.previewScene.keyLightSide}
          keyLightHeight={props.previewScene.keyLightHeight}
          keyLightPower={props.previewScene.keyLightPower}
          foldShadows={props.previewScene.foldShadows}
        />
        <Suspense fallback={null}>
          <PreviewExportRegistrar />
          <GarmentScene {...props} uvModelConfig={uvModelConfig} />
        </Suspense>
      </Canvas>
    </div>
  );
}

function GarmentScene({
  glbUrl,
  fabricColor,
  pieceColors,
  colorMode,
  fabricGradient,
  labelColor,
  previewView,
  view360,
  resetToken,
  studioBackdrop,
  previewScene,
  layers,
  patternSide,
  modelId,
  uvCustomizePanels,
  uvModelConfig,
}: GarmentGLBViewerProps & {
  uvModelConfig: ReturnType<typeof getUvModelConfigForGlb>;
}) {
  const controlsRef = useRef<OrbitControlsHandle>(null);
  const useUvCompositor = uvModelConfig != null;
  const [shirtMesh, setShirtMesh] = useState<THREE.Mesh | null>(null);

  useEffect(() => {
    useGLTF.preload(glbUrl);
  }, [glbUrl]);

  return (
    <>
      <Bounds margin={PREVIEW_BOUNDS_MARGIN}>
        <GarmentModel
          url={glbUrl}
          fabricColor={fabricColor}
          pieceColors={pieceColors}
          colorMode={colorMode}
          fabricGradient={fabricGradient}
          labelColor={labelColor}
          showLabel={previewScene.neckLabel}
          previewScene={previewScene}
          modelId={modelId}
          layers={layers}
          patternSide={patternSide}
          useUvCompositor={useUvCompositor}
          onShirtMesh={setShirtMesh}
        />
        <FramingDirector
          glbUrl={glbUrl}
          resetToken={resetToken}
          previewView={previewView}
          view360={view360}
          controlsRef={controlsRef}
        />
      </Bounds>
      {/* Decals outside Bounds so projector meshes cannot break camera fit. */}
      {shirtMesh && useUvCompositor && uvModelConfig && (
        <>
          <UvDesignTextureComposer
            printMesh={shirtMesh}
            uvLayoutSvg={uvModelConfig.uvLayoutSvg}
            fabricColor={fabricColor}
            pieceColors={pieceColors}
            colorMode={colorMode}
            fabricGradient={fabricGradient}
            layers={layers}
            patternSide={patternSide}
            modelId={modelId}
            customizePanels={uvCustomizePanels ?? null}
            fabricBrightness={previewScene.fabricBrightness}
            fabricContrast={previewScene.fabricContrast}
          />
          {/* Prints are view-only in 3D — edit on the sewing pattern. */}
        </>
      )}
      {shirtMesh && !useUvCompositor && (
        <GarmentShirtDecals
          shirtMesh={shirtMesh}
          layers={layers}
          patternSide={patternSide}
          modelId={modelId}
        />
      )}
      {studioBackdrop && previewScene.backdropShadow && (
        <ContactShadows
          position={[0, -PREVIEW_TARGET_HEIGHT / 2 - 0.06, 0]}
          opacity={0.32}
          scale={5}
          blur={3.2}
          far={2.6}
          resolution={1024}
          color="#0b0b0d"
        />
      )}
      <OrbitControls
        ref={controlsRef}
        enablePan={false}
        minDistance={PREVIEW_ORBIT.minDistance}
        maxDistance={PREVIEW_ORBIT.maxDistance}
        minPolarAngle={Math.PI / 4}
        maxPolarAngle={Math.PI / 1.55}
        autoRotate={view360}
        autoRotateSpeed={1.1}
        makeDefault
      />
    </>
  );
}

function GarmentModel({
  url,
  fabricColor,
  pieceColors,
  colorMode,
  fabricGradient,
  labelColor,
  showLabel,
  previewScene,
  modelId,
  layers,
  patternSide,
  useUvCompositor,
  onShirtMesh,
}: {
  url: string;
  fabricColor: string;
  pieceColors: PieceColors;
  colorMode: "solid" | "gradient";
  fabricGradient: FabricGradient;
  labelColor: string;
  showLabel: boolean;
  previewScene: PreviewSceneState;
  modelId: string;
  layers: PrintLayer[];
  patternSide: "outside" | "inside";
  useUvCompositor: boolean;
  onShirtMesh?: (mesh: THREE.Mesh | null) => void;
}) {
  const { scene } = useGLTF(url);
  const [fabricTexture, setFabricTexture] = useState<THREE.CanvasTexture | null>(
    null,
  );
  const fabricTextureRef = useRef<THREE.CanvasTexture | null>(null);
  const washRoughRef = useRef<THREE.DataTexture | null>(null);

  const root = useMemo(() => {
    const clone = scene.clone(true);
    centerAndScaleGarment(clone, PREVIEW_TARGET_HEIGHT);
    detachMeshMaterials(clone);
    if (getUvModelConfigForGlb(url)) {
      const shirt = findShirtMesh(clone);
      if (shirt) {
        shirt.geometry = calibrateSleeveUvs(shirt.geometry);
        calibrateBodyUvs(shirt.geometry, url);
      }
      const interior = clone.getObjectByName("interior");
      if (interior instanceof THREE.Mesh) interior.geometry = interior.geometry.clone();
    }
    return clone;
  }, [scene, url]);

  useEffect(() => () => {
    const shirt = findShirtMesh(root);
    if (!getUvModelConfigForGlb(url)) return;
    shirt?.geometry.dispose();
    const interior = root.getObjectByName("interior");
    if (interior instanceof THREE.Mesh) interior.geometry.dispose();
  }, [root, url]);

  const garmentMeshAudit = useMemo(() => auditGarmentMeshes(root), [root]);
  const dedicatedPieceMeshes = garmentHasDedicatedPieceMeshes(garmentMeshAudit);

  useEffect(() => {
    if (garmentMeshAudit.structuralIssues.length === 0) return;
    console.info(
      "[Forgex] Garment GLB structure:\n",
      garmentMeshAudit.structuralIssues.join("\n"),
    );
  }, [garmentMeshAudit]);

  const shirtMesh = useMemo(() => findShirtMesh(root), [root]);

  const sleeveUvMasks = useMemo((): SleeveUvMasks | undefined => {
    if (!shirtMesh) return undefined;
    const size = 2048;
    const left = buildPieceUvMaskCanvas(shirtMesh, "sleeve-left", size);
    const right = buildPieceUvMaskCanvas(shirtMesh, "sleeve-right", size);
    if (!left && !right) return undefined;
    return {
      ...(left ? { "sleeve-left": left } : {}),
      ...(right ? { "sleeve-right": right } : {}),
    };
  }, [shirtMesh]);

  useEffect(() => {
    onShirtMesh?.(shirtMesh);
    return () => onShirtMesh?.(null);
  }, [shirtMesh, onShirtMesh]);

  const perPieceSolid =
    colorMode === "solid" &&
    !pieceColorsAreUniform(pieceColors) &&
    dedicatedPieceMeshes;

  const neutralFabricBaseForCompose =
    dedicatedPieceMeshes && colorMode === "solid";

  // Legacy fabric compose (skipped when UV SVG compositor drives material.map).
  useEffect(() => {
    if (useUvCompositor) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const source = await composeGarmentTexture({
        fabricColor: neutralFabricBaseForCompose ? "#ffffff" : fabricColor,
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
        bakeSleevePrints: true,
        layers,
        modelId,
        patternSide,
        sleeveUvMasks,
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
    neutralFabricBaseForCompose,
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
    layers,
    modelId,
    patternSide,
    sleeveUvMasks,
    useUvCompositor,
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
      neutralFabricBaseForCompose ? "#ffffff" : fabricColor,
      fabricBrightness,
      fabricContrast,
    );
    const fabricMain = new THREE.Color(hexForThreeColor(baseFabric));
    // When color is baked into the canvas map, keep material.color white.
    const useMap = fabricTexture != null;
    const useGradient = colorMode === "gradient" && !useMap && !useUvCompositor;
    const gradientBounds = useGradient
      ? computeFabricHeightBounds(root, (mesh) => {
          return classifyGarmentMesh(mesh.name) === "fabric";
        })
      : null;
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
        object.visible = false;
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
      const isInterior = nameLower === "interior";

      if (useUvCompositor && isInterior) {
        paintInteriorFabric(
          object.geometry,
          pieceColors,
          colorMode === "gradient" ? fabricGradient : null,
          previewScene.fabricBrightness,
          previewScene.fabricContrast,
        );
        applyMeshMaterial(object, new THREE.Color(0xffffff), {
          roughness,
          metalness,
          bumpScale,
          vertexColors: true,
          envMapIntensity: washEffect.envMapIntensity,
          map: null,
          roughnessMap: washRoughRef.current,
          sheen: washEffect.sheen,
          sheenRoughness: washEffect.sheenRoughness,
          sheenColor: new THREE.Color().multiplyScalar(washEffect.sheenColorMul),
          normalScale:
            washEffect.normalScale * (0.4 + previewScene.texture * 0.8),
        });
        return;
      }

      const mapForMesh =
        useUvCompositor && isExteriorShirt
          ? undefined
          : useMap && (isExteriorShirt || isInterior)
            ? fabricTexture
            : useMap && role === "fabric"
              ? fabricTexture
              : null;

      const meshFabricTint =
        colorMode === "solid" &&
        (dedicatedPieceMeshes || role === "fabric")
          ? resolveMeshFabricTint(
              object,
              pieceColors,
              fabricColor,
              fabricBrightness,
              fabricContrast,
              dedicatedPieceMeshes,
            )
          : fabricMain;

      // Combined `shirt` mesh: colour baked in UV map. Split piece meshes: tint material only.
      const tintWhite =
        (useUvCompositor && isExteriorShirt) ||
        (!!mapForMesh &&
          colorMode === "solid" &&
          !dedicatedPieceMeshes &&
          role === "fabric");

      applyMeshMaterial(
        object,
        tintWhite ? new THREE.Color(0xffffff) : meshFabricTint,
        {
        roughness,
        metalness,
        bumpScale,
        vertexColors: useGradient && !!gradientBounds && !mapForMesh,
        envMapIntensity: washEffect.envMapIntensity,
        map: mapForMesh === undefined ? undefined : mapForMesh,
        // Do not strip existing maps — only assign our composed fabric map.
        roughnessMap: washRoughRef.current,
        sheen: washEffect.sheen,
        sheenRoughness: washEffect.sheenRoughness,
        sheenColor,
        normalScale: washEffect.normalScale * (0.4 + previewScene.texture * 0.8),
      },
      );
    });
  }, [
    root,
    fabricColor,
    pieceColors,
    dedicatedPieceMeshes,
    neutralFabricBaseForCompose,
    perPieceSolid,
    colorMode,
    fabricGradient,
    labelColor,
    showLabel,
    previewScene,
    fabricTexture,
    useUvCompositor,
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
      // Per-piece fabric tints need vertex colours even when a wash/stitch UV map is set.
      material.vertexColors = !!opts.vertexColors;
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

/** Registers canvas capture for catalogue PNG and turntable WebM exports. */
function PreviewExportRegistrar() {
  const { gl, scene, camera } = useThree();

  useEffect(() => {
    registerPreviewExport({
      capturePng: async () => {
        gl.render(scene, camera);
        return await new Promise<Blob | null>((resolve) => {
          gl.domElement.toBlob((blob) => resolve(blob), "image/png", 1);
        });
      },
      captureTurntableVideo: async (durationMs, onTick) => {
        gl.render(scene, camera);
        const canvas = gl.domElement;
        if (!canvas.captureStream) return null;

        const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
          ? "video/webm;codecs=vp9"
          : "video/webm";
        const stream = canvas.captureStream(30);
        const recorder = new MediaRecorder(stream, { mimeType: mime });
        const chunks: Blob[] = [];
        recorder.ondataavailable = (event) => {
          if (event.data.size > 0) chunks.push(event.data);
        };
        const finished = new Promise<Blob>((resolve) => {
          recorder.onstop = () =>
            resolve(new Blob(chunks, { type: mime.split(";")[0] }));
        });

        const totalSec = Math.max(1, durationMs / 1000);
        let remainingSec = Math.ceil(totalSec);
        onTick?.(remainingSec);
        recorder.start(100);

        const started = performance.now();
        await new Promise<void>((resolve) => {
          const interval = window.setInterval(() => {
            const elapsed = performance.now() - started;
            remainingSec = Math.max(
              0,
              Math.ceil(totalSec - elapsed / 1000),
            );
            onTick?.(remainingSec);
            if (elapsed >= durationMs) {
              window.clearInterval(interval);
              resolve();
            }
          }, 200);
        });

        recorder.stop();
        stream.getTracks().forEach((track) => track.stop());
        return finished;
      },
    });
    return () => registerPreviewExport(null);
  }, [gl, scene, camera]);

  return null;
}

// Fractional regions also support GLBs exported as one combined shirt mesh.
const PART_REGIONS: Record<GarmentPreviewView, [number, number, number, number]> = {
  front: [0.2, 0.8, 0, 1],
  back: [0.2, 0.8, 0, 1],
  right: [0, 0.3, 0.5, 1],
  left: [0.7, 1, 0.5, 1],
  collar: [0.36, 0.64, 0.8, 1],
};

const VIEW_PIECES = {
  front: "front",
  back: "back",
  right: "sleeve-right",
  left: "sleeve-left",
  collar: "neck-rib",
} as const;

function FramingDirector({
  glbUrl,
  resetToken,
  controlsRef,
  previewView,
  view360,
}: {
  glbUrl: string;
  resetToken: number;
  controlsRef: React.RefObject<OrbitControlsHandle | null>;
  previewView: GarmentPreviewView;
  view360: boolean;
}) {
  const bounds = useBounds();
  const { camera, scene, size } = useThree();

  useEffect(() => {
    let animationFrame = 0;
    let stopAnimation: (() => void) | undefined;
    // Wait for the model's world transforms and OrbitControls to mount.
    const frame = requestAnimationFrame(() => {
      if (size.width < 1 || size.height < 1) return;
      const controls = controlsRef.current;
      if (!controls || !(camera instanceof THREE.PerspectiveCamera)) return;
      bounds.refresh();
      const whole = bounds.getSize().box.clone();
      if (whole.isEmpty()) return;
      const region = whole.clone();
      if (!view360) {
        const piece = new THREE.Box3();
        scene.updateMatrixWorld(true);
        scene.traverse((object) => {
          if (object instanceof THREE.Mesh && resolveMeshPieceId(object) === VIEW_PIECES[previewView]) {
            piece.expandByObject(object);
          }
        });
        if (!piece.isEmpty()) {
          region.copy(piece);
        } else {
          const [xMin, xMax, yMin, yMax] = PART_REGIONS[previewView];
          const extent = whole.getSize(new THREE.Vector3());
          region.min.x = whole.min.x + extent.x * xMin;
          region.max.x = whole.min.x + extent.x * xMax;
          region.min.y = whole.min.y + extent.y * yMin;
          region.max.y = whole.min.y + extent.y * yMax;
        }
      }

      const target = region.getCenter(new THREE.Vector3());
      const polar = !view360 && previewView === "collar" ? Math.PI / 3 : PREVIEW_CAMERA.polar;
      const azimuth = view360 ? controls.getAzimuthalAngle() : PREVIEW_VIEW_AZIMUTH[previewView];
      const tanVertical = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const tanHorizontal = tanVertical * (size.width / Math.max(1, size.height));
      let distance = 0;
      if (view360) {
        const { x, y, z } = whole.getSize(new THREE.Vector3());
        distance = turntableDistance(x, y, z, polar, tanHorizontal, tanVertical);
      } else {
        const direction = new THREE.Vector3().setFromSphericalCoords(1, polar, azimuth);
        const right = new THREE.Vector3().crossVectors(camera.up, direction).normalize();
        const up = new THREE.Vector3().crossVectors(direction, right).normalize();
        // Compact panels reserve space outside the canvas for the angle and orbit controls.
        const compactFrame = size.width < 560 || size.height < 436;
        const fitWidth = tanHorizontal * (compactFrame ? 0.88 : 0.78);
        const fitHeight = tanVertical * (compactFrame ? 0.84 : 0.7);
        for (const x of [region.min.x, region.max.x]) {
          for (const y of [region.min.y, region.max.y]) {
            for (const z of [region.min.z, region.max.z]) {
              const offset = new THREE.Vector3(x, y, z).sub(target);
              const depth = offset.dot(direction);
              distance = Math.max(distance,
                depth + Math.abs(offset.dot(right)) / fitWidth,
                depth + Math.abs(offset.dot(up)) / fitHeight);
            }
          }
        }
      }
      const startTarget = controls.target.clone();
      const startOrbit = new THREE.Spherical().setFromVector3(
        camera.position.clone().sub(startTarget),
      );
      const endDistance = THREE.MathUtils.clamp(
        distance, PREVIEW_ORBIT.minDistance, PREVIEW_ORBIT.maxDistance,
      );
      // Follow the shortest orbit arc rather than cutting through the garment.
      const angleDelta = Math.atan2(
        Math.sin(azimuth - startOrbit.theta),
        Math.cos(azimuth - startOrbit.theta),
      );
      const damping = controls.enableDamping;
      controls.enableDamping = false;
      controls.autoRotate = false;
      // Flush any momentum from a previous manual drag before animating.
      controls.update();
      let stopped = false;
      stopAnimation = () => {
        stopped = true;
        cancelAnimationFrame(animationFrame);
        controls.enableDamping = damping;
        controls.autoRotate = view360;
        controls.removeEventListener("start", interrupt);
      };
      const interrupt = () => stopAnimation?.();
      controls.addEventListener("start", interrupt);
      const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 700;
      const started = performance.now();
      const orbit = new THREE.Spherical();
      const offset = new THREE.Vector3();
      const animate = (now: number) => {
        if (stopped) return;
        const progress = duration === 0 ? 1 : Math.min(1, (now - started) / duration);
        const eased = progress * progress * (3 - 2 * progress);
        controls.target.lerpVectors(startTarget, target, eased);
        orbit.set(
          THREE.MathUtils.lerp(startOrbit.radius, endDistance, eased),
          THREE.MathUtils.lerp(startOrbit.phi, polar, eased),
          startOrbit.theta + angleDelta * eased,
        );
        camera.position.copy(controls.target).add(offset.setFromSpherical(orbit));
        camera.lookAt(controls.target);
        controls.update();
        if (progress < 1) {
          animationFrame = requestAnimationFrame(animate);
        } else {
          stopAnimation?.();
        }
      };
      animationFrame = requestAnimationFrame(animate);
    });
    return () => {
      cancelAnimationFrame(frame);
      stopAnimation?.();
    };
  }, [bounds, camera, scene, controlsRef, glbUrl, resetToken, previewView, view360, size.width, size.height]);

  return null;
}
