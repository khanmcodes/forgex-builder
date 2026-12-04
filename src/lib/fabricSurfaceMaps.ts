import * as THREE from "three";

export type FabricSurfaceMapInput = {
  texture: number;
  wrinkles: number;
  knitSize: number;
  fabricWrinkles: boolean;
};

export type FabricSurfaceMaps = {
  bumpMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  bumpScale: number;
};

function hashNoise(x: number, y: number, seed: number) {
  const s = Math.sin(x * 12.9898 + y * 78.233 + seed) * 43758.5453;
  return s - Math.floor(s);
}

function smoothNoise(x: number, y: number, seed: number) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const v00 = hashNoise(x0, y0, seed);
  const v10 = hashNoise(x0 + 1, y0, seed);
  const v01 = hashNoise(x0, y0 + 1, seed);
  const v11 = hashNoise(x0 + 1, y0 + 1, seed);
  const ix0 = v00 + (v10 - v00) * fx;
  const ix1 = v01 + (v11 - v01) * fx;
  return ix0 + (ix1 - ix0) * fy;
}

export function createFabricSurfaceMaps(
  input: FabricSurfaceMapInput,
): FabricSurfaceMaps {
  const size = 256;
  const bumpData = new Uint8Array(size * size);
  const roughData = new Uint8Array(size * size);

  const knit = input.knitSize / 3;
  const macroFreq = 6 + knit * 3;
  const microFreq = 24 + knit * 12;
  const wrinkleAmount = input.fabricWrinkles ? input.wrinkles : 0;
  const textureAmount = input.texture;
  const macroStrength = textureAmount * (0.35 + wrinkleAmount * 0.55);
  const microStrength = textureAmount * (0.15 + wrinkleAmount * 0.35);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const macro =
        smoothNoise(u * macroFreq, v * macroFreq, 1) * 2 - 1;
      const micro =
        smoothNoise(u * microFreq, v * microFreq, 2) * 2 - 1;
      const weave =
        Math.sin((u * microFreq * 1.7 + v * microFreq * 1.3) * Math.PI) *
        0.18;
      const height = macro * macroStrength + micro * microStrength + weave;
      const idx = y * size + x;
      bumpData[idx] = Math.round(Math.min(255, Math.max(0, 128 + height * 110)));
      const rough = 0.5 + height * (0.35 + wrinkleAmount * 0.4);
      roughData[idx] = Math.round(Math.min(255, Math.max(0, rough * 255)));
    }
  }

  const bumpMap = new THREE.DataTexture(bumpData, size, size, THREE.RedFormat);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(5 * knit, 5 * knit);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.needsUpdate = true;

  const roughnessMap = new THREE.DataTexture(
    roughData,
    size,
    size,
    THREE.RedFormat,
  );
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.copy(bumpMap.repeat);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.needsUpdate = true;

  const bumpScale =
    (input.fabricWrinkles ? 0.004 + wrinkleAmount * 0.028 : 0.001) *
    (0.4 + textureAmount * 1.2) *
    knit;

  return { bumpMap, roughnessMap, bumpScale };
}