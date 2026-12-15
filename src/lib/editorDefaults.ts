import {
  DEFAULT_PREVIEW_SCENE,
  type PreviewSceneState,
} from "@/lib/previewSceneSettings";
import {
  createDefaultFabricGradient,
  type FabricGradient,
} from "@/lib/fabricGradient";
import type { PieceColors } from "@/lib/pieceColors";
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
    fabricColor: "#8B3A3B",
    colorMode: "solid",
    fabricGradient: createDefaultFabricGradient("#8B3A3B"),
    backdropColor: "#34373C",
    backdropBrightness: 1,
    backdropContrast: 1,
    studioBackdrop: true,
    hangerColor: "#F5F5F5",
    showHanger: false,
    labelColor: "#FFFFFF",
    previewScene: DEFAULT_PREVIEW_SCENE,
  };
}