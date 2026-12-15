import type { PrintLayer } from "@/lib/designDocument";
import type { CustomizePanel } from "@/lib/uvConfigurator/types";
import type { FabricGradient } from "@/lib/fabricGradient";
import type { PieceColors } from "@/lib/pieceColors";
import type { PreviewSceneState } from "@/lib/previewSceneSettings";

export type ForgexProjectFile = {
  version: 1;
  savedAt: string;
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
  patternSide: "outside" | "inside";
  layers: PrintLayer[];
  /** Per-panel UV SVG customise (gradients, patterns, colours). */
  uvCustomizePanels?: CustomizePanel[];
};

export function serializeProject(data: Omit<ForgexProjectFile, "version" | "savedAt">): string {
  const file: ForgexProjectFile = {
    version: 1,
    savedAt: new Date().toISOString(),
    ...data,
  };
  return JSON.stringify(file, null, 2);
}

export function parseProject(json: string): ForgexProjectFile | null {
  try {
    const data = JSON.parse(json) as ForgexProjectFile;
    if (data.version !== 1 || !Array.isArray(data.layers)) return null;
    return data;
  } catch {
    return null;
  }
}

export function downloadTextFile(filename: string, content: string, mime = "application/json") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}