import { getFabricWashEffect } from "@/lib/fabricWash";

export type BackdropLightMode =
  | "Leaf shadows"
  | "Soft gradient"
  | "Studio grey"
  | "Window light"
  | "Dappled sun"
  | "Spotlight"
  | "None";

export const STUDIO_LIGHTING_PRESETS = [
  "Soft studio",
  "Daylight studio",
  "Product",
  "Overcast",
  "Warm daylight",
] as const;

export type StudioLightingPreset = (typeof STUDIO_LIGHTING_PRESETS)[number];

export function normalizeStudioLightingPreset(
  value: string | undefined | null,
): StudioLightingPreset {
  return (STUDIO_LIGHTING_PRESETS as readonly string[]).includes(value ?? "")
    ? (value as StudioLightingPreset)
    : "Soft studio";
}

export type LabelShapeMode =
  | "Small woven"
  | "Large woven"
  | "Printed"
  | "Heat transfer";

export type PreviewSceneState = {
  studioHdri: boolean;
  hdriPreset: StudioLightingPreset;
  hdriIntensity: number;
  hdriRotation: number;
  backdropShadow: boolean;
  backdropLight: BackdropLightMode;
  invertBackdropLight: boolean;
  neckLabel: boolean;
  autoRotate3d: boolean;
  patternMarkings: boolean;
  material: string;
  foldShadows: boolean;
  fabricWrinkles: boolean;
  wrinkles: number;
  texture: number;
  knitSize: number;
  fabricBrightness: number;
  fabricContrast: number;
  keyLightSide: number;
  keyLightHeight: number;
  keyLightPower: number;
  wash: string;
  washStrength: number;
  washSpotSize: number;
  washPrintsToo: boolean;
  stitchType: string;
  threadColor: string;
  threadFinish: string;
  stitchIntensity: number;
  labelShape: LabelShapeMode;
};

export const DEFAULT_PREVIEW_SCENE: PreviewSceneState = {
  studioHdri: true,
  hdriPreset: "Soft studio",
  hdriIntensity: 1,
  hdriRotation: 0,
  backdropShadow: true,
  backdropLight: "Soft gradient",
  invertBackdropLight: false,
  neckLabel: false,
  autoRotate3d: false,
  patternMarkings: true,
  material: "Cotton",
  foldShadows: true,
  fabricWrinkles: true,
  wrinkles: 0.5,
  texture: 0.5,
  knitSize: 3,
  fabricBrightness: 1,
  fabricContrast: 1,
  keyLightSide: 67,
  keyLightHeight: 24,
  keyLightPower: 3,
  wash: "None",
  washStrength: 50,
  washSpotSize: 50,
  washPrintsToo: true,
  stitchType: "None",
  threadColor: "#E8E8E8",
  threadFinish: "Matte",
  stitchIntensity: 0.85,
  labelShape: "Small woven",
};

/** Merge partial / legacy saved scenes with current defaults. */
export function normalizePreviewScene(
  partial?: Partial<PreviewSceneState> | null,
): PreviewSceneState {
  return {
    ...DEFAULT_PREVIEW_SCENE,
    ...(partial ?? {}),
    hdriPreset: normalizeStudioLightingPreset(partial?.hdriPreset),
    // Backdrop light / invert are no longer user-editable.
    backdropLight: DEFAULT_PREVIEW_SCENE.backdropLight,
    invertBackdropLight: false,
    stitchType: partial?.stitchType ?? DEFAULT_PREVIEW_SCENE.stitchType,
    threadColor: partial?.threadColor ?? DEFAULT_PREVIEW_SCENE.threadColor,
    threadFinish: partial?.threadFinish ?? DEFAULT_PREVIEW_SCENE.threadFinish,
    stitchIntensity:
      partial?.stitchIntensity ?? DEFAULT_PREVIEW_SCENE.stitchIntensity,
  };
}

const MATERIAL_ROUGHNESS: Record<string, number> = {
  Cotton: 0.88,
  Polyester: 0.42,
  Fleece: 0.95,
  Jersey: 0.78,
  Linen: 0.9,
};

export function materialRoughness(material: string, wash: string, wrinkles: number) {
  const base = MATERIAL_ROUGHNESS[material] ?? 0.85;
  const washBoost = getFabricWashEffect(wash).roughnessAdd;
  return Math.min(1, base + washBoost + wrinkles * 0.12);
}

export function keyLightPosition(sideDeg: number, heightDeg: number, distance = 5) {
  const side = (sideDeg * Math.PI) / 180;
  const height = (heightDeg * Math.PI) / 180;
  const y = Math.sin(height) * distance;
  const h = Math.cos(height) * distance;
  return [
    Math.sin(side) * h,
    y + 1.2,
    Math.cos(side) * h,
  ] as [number, number, number];
}

export function classifyGarmentMesh(name: string): "fabric" | "hanger" | "label" {
  const n = name.toLowerCase();
  if (/label|tag|neck|woven|brand/.test(n)) return "label";
  if (
    /hanger|hook|clip|rail|bar|shoulder/.test(n) &&
    !/shirt|tee|garment|body|fabric|cloth|mesh|front|back/.test(n)
  ) {
    return "hanger";
  }
  return "fabric";
}