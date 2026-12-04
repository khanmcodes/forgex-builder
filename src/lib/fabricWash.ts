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

type WashVisualEffect = {
  roughnessAdd: number;
  metalnessAdd: number;
  bumpScaleMul: number;
  brightnessMul: number;
  contrastMul: number;
  envMapIntensity: number;
};

const DEFAULT_WASH_EFFECT: WashVisualEffect = {
  roughnessAdd: 0,
  metalnessAdd: 0,
  bumpScaleMul: 1,
  brightnessMul: 1,
  contrastMul: 1,
  envMapIntensity: 1.1,
};

const LEGACY_WASH_ALIASES: Record<string, FabricWashOption> = {
  Light: "Vintage",
  Medium: "Stone wash",
  Heavy: "Bleach wash",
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
  },
  "Acid wash": {
    roughnessAdd: 0.14,
    metalnessAdd: 0.02,
    bumpScaleMul: 1.45,
    brightnessMul: 1.04,
    contrastMul: 1.22,
    envMapIntensity: 1.05,
  },
  "Mineral wash": {
    roughnessAdd: 0.12,
    metalnessAdd: 0.01,
    bumpScaleMul: 1.38,
    brightnessMul: 0.97,
    contrastMul: 1.08,
    envMapIntensity: 1,
  },
  "Bleach wash": {
    roughnessAdd: 0.08,
    metalnessAdd: 0,
    bumpScaleMul: 1.05,
    brightnessMul: 1.18,
    contrastMul: 0.82,
    envMapIntensity: 0.92,
  },
  "Stone wash": {
    roughnessAdd: 0.18,
    metalnessAdd: 0.01,
    bumpScaleMul: 1.55,
    brightnessMul: 1.02,
    contrastMul: 0.94,
    envMapIntensity: 0.88,
  },
  "Enzyme stone wash": {
    roughnessAdd: 0.14,
    metalnessAdd: 0.005,
    bumpScaleMul: 1.32,
    brightnessMul: 1.05,
    contrastMul: 0.9,
    envMapIntensity: 0.94,
  },
  "Ice wash": {
    roughnessAdd: 0.06,
    metalnessAdd: 0.015,
    bumpScaleMul: 1.08,
    brightnessMul: 1.12,
    contrastMul: 0.92,
    envMapIntensity: 1.15,
  },
  "Snow wash": {
    roughnessAdd: 0.11,
    metalnessAdd: 0,
    bumpScaleMul: 1.12,
    brightnessMul: 1.22,
    contrastMul: 0.78,
    envMapIntensity: 0.9,
  },
  "Caustic wash": {
    roughnessAdd: 0.16,
    metalnessAdd: 0.02,
    bumpScaleMul: 1.48,
    brightnessMul: 1.1,
    contrastMul: 1.15,
    envMapIntensity: 0.86,
  },
  "Permanganate spray": {
    roughnessAdd: 0.09,
    metalnessAdd: 0.03,
    bumpScaleMul: 1.25,
    brightnessMul: 0.94,
    contrastMul: 1.05,
    envMapIntensity: 1.02,
  },
  "Laser wash": {
    roughnessAdd: 0.05,
    metalnessAdd: 0.04,
    bumpScaleMul: 0.92,
    brightnessMul: 1.08,
    contrastMul: 1.12,
    envMapIntensity: 1.2,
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

export function getFabricWashEffect(wash: string): WashVisualEffect {
  const key = normalizeFabricWash(wash);
  return WASH_EFFECTS[key] ?? DEFAULT_WASH_EFFECT;
}