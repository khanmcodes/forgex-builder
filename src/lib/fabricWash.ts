import * as THREE from "three";

export const FABRIC_WASH_OPTIONS = [
  "None",
  "Vintage",
  "Acid wash",
  "Mineral wash",
  "Bleach wash",
  "Stone wash",
  "Enzyme stone wash",
  "Ice wash",
  "Snow wash",
  "Caustic wash",
  "Permanganate spray",
  "Laser wash",
] as const;

export type FabricWashOption = (typeof FABRIC_WASH_OPTIONS)[number];

/** Code-friendly preset ids (clean / acid_wash / stone_wash / vintage). */
export type WashPresetId =
  | "clean"
  | "vintage"
  | "acid_wash"
  | "mineral_wash"
  | "bleach_wash"
  | "stone_wash"
  | "enzyme_stone_wash"
  | "ice_wash"
  | "snow_wash"
  | "caustic_wash"
  | "permanganate_spray"
  | "laser_wash";

export type WashVisualEffect = {
  roughnessAdd: number;
  metalnessAdd: number;
  bumpScaleMul: number;
  brightnessMul: number;
  contrastMul: number;
  envMapIntensity: number;
  /** MeshPhysicalMaterial sheen amount (0–1). */
  sheen: number;
  sheenRoughness: number;
  /** Multiplier on fabric color for sheen tint. */
  sheenColorMul: number;
  /** How strongly the grayscale wash map multiplies the base color. */
  washMapStrength: number;
  /** Extra roughness map contrast from wash. */
  roughnessMapContrast: number;
  normalScale: number;
};

const DEFAULT_WASH_EFFECT: WashVisualEffect = {
  roughnessAdd: 0,
  metalnessAdd: 0,
  bumpScaleMul: 1,
  brightnessMul: 1,
  contrastMul: 1,
  envMapIntensity: 1.1,
  sheen: 0.18,
  sheenRoughness: 0.72,
  sheenColorMul: 1,
  washMapStrength: 0,
  roughnessMapContrast: 0,
  normalScale: 0.35,
};

const LEGACY_WASH_ALIASES: Record<string, FabricWashOption> = {
  Light: "Vintage",
  Medium: "Stone wash",
  Heavy: "Bleach wash",
  clean: "None",
  Clean: "None",
  acid_wash: "Acid wash",
  stone_wash: "Stone wash",
  vintage: "Vintage",
  Vintage: "Vintage",
};

const WASH_ID_BY_OPTION: Record<FabricWashOption, WashPresetId> = {
  None: "clean",
  Vintage: "vintage",
  "Acid wash": "acid_wash",
  "Mineral wash": "mineral_wash",
  "Bleach wash": "bleach_wash",
  "Stone wash": "stone_wash",
  "Enzyme stone wash": "enzyme_stone_wash",
  "Ice wash": "ice_wash",
  "Snow wash": "snow_wash",
  "Caustic wash": "caustic_wash",
  "Permanganate spray": "permanganate_spray",
  "Laser wash": "laser_wash",
};

const WASH_EFFECTS: Record<FabricWashOption, WashVisualEffect> = {
  None: DEFAULT_WASH_EFFECT,
  Vintage: {
    roughnessAdd: 0.1,
    metalnessAdd: 0,
    bumpScaleMul: 1.15,
    brightnessMul: 1.06,
    contrastMul: 0.88,
    envMapIntensity: 0.95,
    sheen: 0.12,
    sheenRoughness: 0.82,
    sheenColorMul: 0.92,
    washMapStrength: 0.55,
    roughnessMapContrast: 0.35,
    normalScale: 0.55,
  },
  "Acid wash": {
    roughnessAdd: 0.14,
    metalnessAdd: 0.02,
    bumpScaleMul: 1.45,
    brightnessMul: 1.04,
    contrastMul: 1.22,
    envMapIntensity: 1.05,
    sheen: 0.22,
    sheenRoughness: 0.55,
    sheenColorMul: 1.05,
    washMapStrength: 0.85,
    roughnessMapContrast: 0.65,
    normalScale: 0.8,
  },
  "Mineral wash": {
    roughnessAdd: 0.12,
    metalnessAdd: 0.01,
    bumpScaleMul: 1.38,
    brightnessMul: 0.97,
    contrastMul: 1.08,
    envMapIntensity: 1,
    sheen: 0.16,
    sheenRoughness: 0.7,
    sheenColorMul: 0.95,
    washMapStrength: 0.7,
    roughnessMapContrast: 0.5,
    normalScale: 0.7,
  },
  "Bleach wash": {
    roughnessAdd: 0.08,
    metalnessAdd: 0,
    bumpScaleMul: 1.05,
    brightnessMul: 1.18,
    contrastMul: 0.82,
    envMapIntensity: 0.92,
    sheen: 0.1,
    sheenRoughness: 0.88,
    sheenColorMul: 1.1,
    washMapStrength: 0.75,
    roughnessMapContrast: 0.25,
    normalScale: 0.4,
  },
  "Stone wash": {
    roughnessAdd: 0.18,
    metalnessAdd: 0.01,
    bumpScaleMul: 1.55,
    brightnessMul: 1.02,
    contrastMul: 0.94,
    envMapIntensity: 0.88,
    sheen: 0.14,
    sheenRoughness: 0.78,
    sheenColorMul: 0.9,
    washMapStrength: 0.9,
    roughnessMapContrast: 0.7,
    normalScale: 0.95,
  },
  "Enzyme stone wash": {
    roughnessAdd: 0.14,
    metalnessAdd: 0.005,
    bumpScaleMul: 1.32,
    brightnessMul: 1.05,
    contrastMul: 0.9,
    envMapIntensity: 0.94,
    sheen: 0.15,
    sheenRoughness: 0.75,
    sheenColorMul: 0.94,
    washMapStrength: 0.72,
    roughnessMapContrast: 0.55,
    normalScale: 0.75,
  },
  "Ice wash": {
    roughnessAdd: 0.06,
    metalnessAdd: 0.015,
    bumpScaleMul: 1.08,
    brightnessMul: 1.12,
    contrastMul: 0.92,
    envMapIntensity: 1.15,
    sheen: 0.28,
    sheenRoughness: 0.45,
    sheenColorMul: 1.08,
    washMapStrength: 0.5,
    roughnessMapContrast: 0.3,
    normalScale: 0.45,
  },
  "Snow wash": {
    roughnessAdd: 0.11,
    metalnessAdd: 0,
    bumpScaleMul: 1.12,
    brightnessMul: 1.22,
    contrastMul: 0.78,
    envMapIntensity: 0.9,
    sheen: 0.1,
    sheenRoughness: 0.9,
    sheenColorMul: 1.12,
    washMapStrength: 0.8,
    roughnessMapContrast: 0.4,
    normalScale: 0.5,
  },
  "Caustic wash": {
    roughnessAdd: 0.16,
    metalnessAdd: 0.02,
    bumpScaleMul: 1.48,
    brightnessMul: 1.1,
    contrastMul: 1.15,
    envMapIntensity: 0.86,
    sheen: 0.18,
    sheenRoughness: 0.62,
    sheenColorMul: 1.02,
    washMapStrength: 0.88,
    roughnessMapContrast: 0.68,
    normalScale: 0.85,
  },
  "Permanganate spray": {
    roughnessAdd: 0.09,
    metalnessAdd: 0.03,
    bumpScaleMul: 1.25,
    brightnessMul: 0.94,
    contrastMul: 1.05,
    envMapIntensity: 1.02,
    sheen: 0.2,
    sheenRoughness: 0.6,
    sheenColorMul: 0.88,
    washMapStrength: 0.78,
    roughnessMapContrast: 0.58,
    normalScale: 0.65,
  },
  "Laser wash": {
    roughnessAdd: 0.05,
    metalnessAdd: 0.04,
    bumpScaleMul: 0.92,
    brightnessMul: 1.08,
    contrastMul: 1.12,
    envMapIntensity: 1.2,
    sheen: 0.25,
    sheenRoughness: 0.5,
    sheenColorMul: 1.04,
    washMapStrength: 0.6,
    roughnessMapContrast: 0.45,
    normalScale: 0.4,
  },
};

export function normalizeFabricWash(wash: string): FabricWashOption {
  const aliased = LEGACY_WASH_ALIASES[wash];
  if (aliased) return aliased;
  if ((FABRIC_WASH_OPTIONS as readonly string[]).includes(wash)) {
    return wash as FabricWashOption;
  }
  return "None";
}

export function washPresetId(wash: string): WashPresetId {
  return WASH_ID_BY_OPTION[normalizeFabricWash(wash)];
}

export function getFabricWashEffect(wash: string): WashVisualEffect {
  const key = normalizeFabricWash(wash);
  return WASH_EFFECTS[key] ?? DEFAULT_WASH_EFFECT;
}

function hash2d(x: number, y: number, seed = 0) {
  const s = Math.sin(x * 12.9898 + y * 78.233 + seed * 45.164) * 43758.5453;
  return s - Math.floor(s);
}

function fbm(x: number, y: number, octaves: number, seed: number) {
  let amp = 0.5;
  let freq = 1;
  let sum = 0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * hash2d(x * freq, y * freq, seed + i);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / Math.max(1e-6, norm);
}

/**
 * Draws a grayscale wash variation map into an existing canvas context
 * using multiply-friendly values (mid-gray = no change).
 * Noise is generated at a lower resolution and upscaled for speed.
 */
export function drawWashMap(
  ctx: CanvasRenderingContext2D,
  size: number,
  wash: string,
  strengthPct: number,
  spotSizePct: number,
) {
  const effect = getFabricWashEffect(wash);
  const strength =
    Math.max(0, Math.min(1, strengthPct / 100)) * effect.washMapStrength;
  if (strength <= 0 || normalizeFabricWash(wash) === "None") return;

  const id = washPresetId(wash);
  const noiseSize = 256;
  const cell = Math.max(2, Math.round((spotSizePct / 100) * 18));
  const image = new ImageData(noiseSize, noiseSize);
  const d = image.data;

  for (let y = 0; y < noiseSize; y++) {
    for (let x = 0; x < noiseSize; x++) {
      const u = x / noiseSize;
      const v = y / noiseSize;
      const nx = x / cell;
      const ny = y / cell;

      let n = fbm(nx * 0.35, ny * 0.35, 3, 1);
      if (id === "acid_wash" || id === "caustic_wash") {
        const blot = fbm(nx * 0.9, ny * 0.9, 2, 7);
        n = Math.pow(Math.abs(blot * 2 - 1), 0.65);
      } else if (id === "stone_wash" || id === "enzyme_stone_wash") {
        const pebble = fbm(nx * 1.4, ny * 1.4, 2, 3);
        n = 0.45 + pebble * 0.55;
      } else if (id === "vintage") {
        const fade = Math.hypot(u - 0.5, v - 0.45);
        n = 0.55 + fbm(nx * 0.25, ny * 0.25, 2, 2) * 0.35 - fade * 0.25;
      } else if (id === "bleach_wash" || id === "snow_wash") {
        n = 0.65 + fbm(nx * 0.5, ny * 0.5, 2, 4) * 0.45;
      } else if (id === "laser_wash") {
        const bands = Math.abs(Math.sin(v * Math.PI * 28 + n * 4));
        n = 0.4 + bands * 0.5;
      } else if (id === "permanganate_spray") {
        const spray = Math.pow(fbm(nx * 2.2, ny * 2.2, 2, 9), 1.6);
        n = 0.35 + spray * 0.7;
      }

      const delta = (n - 0.5) * strength * 160;
      const g = Math.max(0, Math.min(255, Math.round(128 + delta)));
      const i = (y * noiseSize + x) * 4;
      d[i] = g;
      d[i + 1] = g;
      d[i + 2] = g;
      d[i + 3] = 255;
    }
  }

  const tmp = document.createElement("canvas");
  tmp.width = noiseSize;
  tmp.height = noiseSize;
  const tctx = tmp.getContext("2d");
  if (!tctx) return;
  tctx.putImageData(image, 0, 0);

  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(tmp, 0, 0, size, size);
  ctx.restore();
}

/** Optional artist wash map paths (not required; procedural fallback is used). */
export const EXPECTED_WASH_MAP_FILES = [
  "/textures/wash/clean.png",
  "/textures/wash/acid_wash.png",
  "/textures/wash/stone_wash.png",
  "/textures/wash/vintage.png",
] as const;

export function createWashRoughnessTexture(
  wash: string,
  strengthPct: number,
  size = 512,
): THREE.DataTexture | null {
  const effect = getFabricWashEffect(wash);
  const strength =
    Math.max(0, Math.min(1, strengthPct / 100)) * effect.roughnessMapContrast;
  if (strength <= 0 || normalizeFabricWash(wash) === "None") return null;

  const data = new Uint8Array(size * size);
  const cell = 8;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm(x / cell, y / cell, 3, 11);
      const v = Math.max(0, Math.min(1, 0.5 + (n - 0.5) * strength * 1.4));
      data[y * size + x] = Math.round(v * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RedFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}
