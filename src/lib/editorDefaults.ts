import {
  DEFAULT_PREVIEW_SCENE,
  type PreviewSceneState,
} from "@/lib/previewSceneSettings";
import {
  createDefaultFabricGradient,
  type FabricGradient,
} from "@/lib/fabricGradient";
import {
  createDefaultPieceColors,
  type PieceColors,
} from "@/lib/pieceColors";
import { DEFAULT_FABRIC_COLOR } from "@/lib/kitFabricColors";
import type { CustomizePanel } from "@/lib/uvConfigurator/types";

const STORAGE_KEY = "forgex-default-settings";

export type SavedEditorDefaults = {
  fabricColor: string;
  pieceColors?: PieceColors;
  colorMode: "solid" | "gradient";
  fabricGradient: FabricGradient;
  backdropColor: string;
  backdropBrightness: number;
  backdropContrast: number;
  studioBackdrop: boolean;
  hangerColor: string;
  showHanger: boolean;
  labelColor: string;
  previewScene: PreviewSceneState;
  uvCustomizePanels?: CustomizePanel[];
};

export function loadSavedDefaults(): SavedEditorDefaults | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SavedEditorDefaults;
  } catch {
    return null;
  }
}

export function saveDefaults(data: SavedEditorDefaults) {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function clearSavedDefaults() {
  if (typeof localStorage === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
}

export function factoryDefaults(): SavedEditorDefaults {
  return {
    fabricColor: DEFAULT_FABRIC_COLOR,
    pieceColors: createDefaultPieceColors(DEFAULT_FABRIC_COLOR),
    colorMode: "solid",
    fabricGradient: createDefaultFabricGradient(DEFAULT_FABRIC_COLOR),
    backdropColor: "#25282C",
    backdropBrightness: 1,
    backdropContrast: 1,
    studioBackdrop: true,
    hangerColor: "#F5F5F5",
    showHanger: false,
    labelColor: "#FFFFFF",
    previewScene: DEFAULT_PREVIEW_SCENE,
  };
}