import type { CustomizePanel } from "./types";
import {
  extractCustomizeData,
  parseSvgDocument,
} from "./svgCustomize";
import { R_NECK_SHIRT_UV_CONFIG } from "./constants";
import type { FabricGradient } from "@/lib/fabricGradient";
import type { PieceColors } from "@/lib/pieceColors";
import { pieceColorsToCustomizePanels } from "./pieceColorsBridge";

export async function loadDefaultCustomizePanels(): Promise<CustomizePanel[]> {
  if (typeof fetch === "undefined") return [];
  const res = await fetch(R_NECK_SHIRT_UV_CONFIG.uvLayoutSvg);
  const text = await res.text();
  const doc = parseSvgDocument(text);
  return extractCustomizeData(doc);
}

export function mergeCustomizePanels(
  base: CustomizePanel[],
  saved: CustomizePanel[] | null | undefined,
  pieceColors: PieceColors,
  colorMode: "solid" | "gradient",
  fabricGradient: FabricGradient,
): CustomizePanel[] {
  const byId = new Map(saved?.map((p) => [p.id, p]) ?? []);
  const merged = base.map((panel) => {
    const prev = byId.get(panel.id);
    if (!prev) return panel;
    return { ...panel, ...prev, label: panel.label };
  });
  return pieceColorsToCustomizePanels(
    merged,
    pieceColors,
    colorMode,
    fabricGradient,
  );
}

export function customizePanelsToJson(panels: CustomizePanel[]): string {
  return JSON.stringify(panels);
}

export function parseCustomizePanelsJson(
  raw: string | undefined,
): CustomizePanel[] | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as CustomizePanel[];
    return Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}