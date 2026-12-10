"use client";

import { Environment, Lightformer } from "@react-three/drei";
import { Suspense, useMemo } from "react";
import {
  keyLightPosition,
  normalizeStudioLightingPreset,
  type StudioLightingPreset,
} from "@/lib/previewSceneSettings";

type StudioLightingProps = {
  studioHdri: boolean;
  hdriPreset: StudioLightingPreset;
  hdriIntensity: number;
  hdriRotation: number;
  keyLightSide: number;
  keyLightHeight: number;
  keyLightPower: number;
  foldShadows: boolean;
};

const HDRI_FILES: Record<StudioLightingPreset, string> = {
  "Soft studio": "/hdri/studio_small_09_1k.hdr",
  "Daylight studio": "/hdri/photo_studio_loft_hall_1k.hdr",
  Product: "/hdri/studio_small_03_1k.hdr",
  Overcast: "/hdri/kloofendal_overcast_1k.hdr",
  "Warm daylight": "/hdri/lebombo_1k.hdr",
};

export function StudioLighting({
  studioHdri,
  hdriPreset,
  hdriIntensity,
  hdriRotation,
  keyLightSide,
  keyLightHeight,
  keyLightPower,
  foldShadows,
}: StudioLightingProps) {
  const keyPosition = useMemo(
    () => keyLightPosition(keyLightSide, keyLightHeight),
    [keyLightSide, keyLightHeight],
  );
  const preset = normalizeStudioLightingPreset(hdriPreset);

  const keyIntensity = keyLightPower * (studioHdri ? 0.22 : 0.38);
  const fillIntensity = keyLightPower * 0.12;
  const keyColor = preset === "Warm daylight" ? "#fff1dc" : "#ffffff";

  return (
    <>
      {!studioHdri && (
        <>
          <ambientLight intensity={foldShadows ? 0.28 : 0.38} />
          <hemisphereLight color="#f4f4f5" groundColor="#3a3a3e" intensity={0.55} />
          <directionalLight position={[-3.2, 2.5, -1.8]} intensity={fillIntensity} />
        </>
      )}
      <directionalLight
        position={keyPosition}
        intensity={keyIntensity}
        color={keyColor}
      />
      {studioHdri && (
        <Suspense fallback={null}>
          <Environment
            key={preset}
            files={HDRI_FILES[preset]}
            resolution={512}
            frames={1}
            background={false}
            environmentIntensity={hdriIntensity * 0.85}
            environmentRotation={[0, (hdriRotation * Math.PI) / 180, 0]}
          >
            <StudioAccents preset={preset} />
          </Environment>
        </Suspense>
      )}
    </>
  );
}

/**
 * Softbox accents layered over the HDRI so the garment gets a clear key
 * direction and rim separation. Garment sits at the origin, camera on +Z.
 */
function StudioAccents({ preset }: { preset: StudioLightingPreset }) {
  switch (preset) {
    case "Soft studio":
      return (
        <>
          <Lightformer form="rect" intensity={4} position={[-4, 2.5, 3]} scale={[4, 5, 1]} target={[0, 0, 0]} />
          <Lightformer form="rect" intensity={2} position={[0, 6, 0.5]} scale={[6, 4, 1]} target={[0, 0, 0]} />
          <Lightformer form="rect" intensity={1.5} position={[-3, 1.2, -3.5]} scale={[1, 5, 1]} target={[0, 0, 0]} />
          <Lightformer form="rect" intensity={1.5} position={[3, 1.2, -3.5]} scale={[1, 5, 1]} target={[0, 0, 0]} />
        </>
      );
    case "Product":
      return (
        <>
          <Lightformer form="rect" intensity={6} position={[-3, 2.5, 3]} scale={[3, 4.5, 1]} target={[0, 0, 0]} />
          <Lightformer form="rect" intensity={4} position={[-3.2, 1, -3]} scale={[0.6, 6, 1]} target={[0, 0, 0]} />
          <Lightformer form="rect" intensity={4} position={[3.2, 1, -3]} scale={[0.6, 6, 1]} target={[0, 0, 0]} />
        </>
      );
    case "Daylight studio":
      return (
        <Lightformer form="rect" intensity={2} position={[0, 6, 1]} scale={[6, 4, 1]} target={[0, 0, 0]} />
      );
    case "Overcast":
      return (
        <Lightformer form="rect" intensity={1.5} position={[0, 2, 6]} scale={[8, 5, 1]} target={[0, 0, 0]} />
      );
    case "Warm daylight":
      return (
        <Lightformer form="rect" color="#ffe2bd" intensity={3} position={[-5, 3, 2.5]} scale={[3, 6, 1]} target={[0, 0, 0]} />
      );
  }
}
