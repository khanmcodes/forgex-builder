"use client";

import { Environment } from "@react-three/drei";
import { Suspense, useMemo } from "react";
import { keyLightPosition } from "@/lib/previewSceneSettings";

type StudioLightingProps = {
  studioHdri: boolean;
  hdriIntensity: number;
  hdriRotation: number;
  keyLightSide: number;
  keyLightHeight: number;
  keyLightPower: number;
  foldShadows: boolean;
};

export function StudioLighting({
  studioHdri,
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

  const keyIntensity = keyLightPower * 0.42;
  const fillIntensity = keyLightPower * 0.12;

  return (
    <>
      <ambientLight intensity={foldShadows ? 0.28 : 0.42} />
      <hemisphereLight
        color="#f4f4f5"
        groundColor="#2a2a2e"
        intensity={studioHdri ? hdriIntensity * 0.55 : 0.25}
      />
      <directionalLight
        position={keyPosition}
        intensity={keyIntensity}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight position={[-3.2, 2.5, -1.8]} intensity={fillIntensity} />
      <directionalLight position={[0.5, -0.5, 3]} intensity={fillIntensity * 0.65} />
      {studioHdri && (
        <Suspense fallback={null}>
          <Environment
            preset="studio"
            environmentIntensity={hdriIntensity * 0.85}
            environmentRotation={[
              0,
              (hdriRotation * Math.PI) / 180,
              0,
            ]}
          />
        </Suspense>
      )}
    </>
  );
}