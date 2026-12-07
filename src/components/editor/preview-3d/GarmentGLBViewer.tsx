"use client";

import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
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
import { getFabricWashEffect } from "@/lib/fabricWash";
import {
  classifyGarmentMesh,
  materialRoughness,
  type PreviewSceneState,
} from "@/lib/previewSceneSettings";
import { StudioLighting } from "./StudioLighting";
import type { PrintLayer } from "@/lib/designDocument";
import { composeGarmentTexture } from "@/lib/composeGarmentTexture";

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
  modelId,
}: GarmentGLBViewerProps) {
  const controlsRef = useRef<OrbitControlsHandle>(null);

  useEffect(() => {
    useGLTF.preload(glbUrl);
  }, [glbUrl]);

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
          layers={layers}
          modelId={modelId}
        />
        <FramingDirector
          glbUrl={glbUrl}
          resetToken={resetToken}
          controlsRef={controlsRef}
        />
      </Bounds>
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
        enablePan={false}
        minDistance={PREVIEW_ORBIT.minDistance}
        maxDistance={PREVIEW_ORBIT.maxDistance}
        minPolarAngle={Math.PI / 4}
        maxPolarAngle={Math.PI / 1.55}
        autoRotate={view360}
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
  layers,
  modelId,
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
  layers: PrintLayer[];
  modelId: string;
}) {
  const { scene } = useGLTF(url);
  const [printTexture, setPrintTexture] = useState<THREE.CanvasTexture | null>(
    null,
  );
  const printTextureRef = useRef<THREE.CanvasTexture | null>(null);

  const useBakedTexture = layers.some((l) => l.visible);

  useEffect(() => {
    if (!useBakedTexture) {
      printTextureRef.current?.dispose();
      printTextureRef.current = null;
      setPrintTexture(null);
      return;
    }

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
        washPrintsToo: previewScene.washPrintsToo,
        layers,
        modelId,
      });
      if (cancelled || !source) return;
      const tex = new THREE.CanvasTexture(source as HTMLCanvasElement);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.flipY = false;
      tex.needsUpdate = true;
      printTextureRef.current?.dispose();
      printTextureRef.current = tex;
      setPrintTexture(tex);
    }, 80);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    useBakedTexture,
    fabricColor,
    colorMode,
    fabricGradient,
    layers,
    modelId,
    previewScene.fabricBrightness,
    previewScene.fabricContrast,
    previewScene.wash,
    previewScene.washStrength,
    previewScene.washSpotSize,
    previewScene.washPrintsToo,
  ]);

  useEffect(() => {
    return () => {
      printTextureRef.current?.dispose();
    };
  }, []);
  const root = useMemo(() => {
    const clone = scene.clone(true);
    centerAndScaleGarment(clone, PREVIEW_TARGET_HEIGHT);
    return clone;
  }, [scene]);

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
    const useGradient = colorMode === "gradient" && !useBakedTexture;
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
    const baseMetalness = previewScene.material === "Polyester" ? 0.08 : 0.02;
    const metalness = Math.min(
      1,
      baseMetalness + washEffect.metalnessAdd,
    );

    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const role = classifyGarmentMesh(object.name);

      if (role === "hanger") {
        object.visible = showHanger;
        ensureMeshStandardMaterial(object);
        applyMeshMaterial(object, hanger, {
          roughness: 0.35,
          metalness: 0.85,
          bumpScale: 0,
        });
        return;
      }

      if (role === "label") {
        object.visible = showLabel;
        ensureMeshStandardMaterial(object);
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
        });
        return;
      }

      object.visible = true;
      ensureMeshStandardMaterial(object);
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
      applyMeshMaterial(object, fabricMain, {
        roughness,
        metalness,
        bumpScale,
        vertexColors: useGradient && !!gradientBounds,
        envMapIntensity: washEffect.envMapIntensity,
        map: useBakedTexture ? printTexture : null,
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
    useBakedTexture,
    printTexture,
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

function ensureMeshStandardMaterial(mesh: THREE.Mesh) {
  const assign = (material: THREE.Material | undefined) => {
    if (!material || material instanceof THREE.MeshStandardMaterial) return;
    mesh.material = new THREE.MeshStandardMaterial({
      color:
        "color" in material
          ? (material as THREE.MeshStandardMaterial).color.clone()
          : new THREE.Color(0xffffff),
      roughness: 0.85,
      metalness: 0.02,
    });
  };

  if (Array.isArray(mesh.material)) {
    mesh.material = mesh.material.map((material) => {
      if (!material || material instanceof THREE.MeshStandardMaterial) {
        return material ?? new THREE.MeshStandardMaterial({ color: 0xffffff });
      }
      return new THREE.MeshStandardMaterial({
        color:
          "color" in material
            ? (material as THREE.MeshStandardMaterial).color.clone()
            : new THREE.Color(0xffffff),
        roughness: 0.85,
        metalness: 0.02,
      });
    });
    return;
  }

  assign(mesh.material);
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
  },
) {
  const materials = Array.isArray(mesh.material)
    ? mesh.material
    : [mesh.material];

  for (const material of materials) {
    if (!material) continue;
    if (material instanceof THREE.MeshStandardMaterial) {
      material.map = opts.map ?? null;
      material.vertexColors = !!opts.vertexColors && !opts.map;
      if (opts.map || opts.vertexColors) {
        material.color.set(0xffffff);
      } else {
        material.color.copy(color);
      }
      material.roughness = opts.roughness;
      material.metalness = opts.metalness;
      material.envMapIntensity = opts.envMapIntensity ?? 1.1;
      if (material.bumpScale !== undefined) {
        material.bumpScale = opts.bumpScale;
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

  useEffect(() => {
    let cancelled = false;
    let innerFrame = 0;
    const outerFrame = requestAnimationFrame(() => {
      if (cancelled) return;
      bounds.refresh().fit();
      innerFrame = requestAnimationFrame(() => {
        if (cancelled) return;
        bounds.refresh().fit();
        const controls = controlsRef.current;
        if (controls) {
          controls.setAzimuthalAngle(PREVIEW_VIEW_AZIMUTH.front);
          controls.setPolarAngle(PREVIEW_CAMERA.polar);
          controls.update();
        }
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(outerFrame);
      cancelAnimationFrame(innerFrame);
    };
  }, [bounds, controlsRef, glbUrl, resetToken]);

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
