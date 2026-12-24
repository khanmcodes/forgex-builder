import type { FabricGradient } from "@/lib/fabricGradient";
import { sortGradientStops, gradientForPiece } from "@/lib/fabricGradient";
import {
  pieceUsesFabricGradient,
  type PieceColors,
} from "@/lib/pieceColors";
import { ELEMENT_TO_PIECE } from "./constants";
import type { CustomizePanel } from "./types";

const PANEL_ID_BY_ELEMENT: Record<string, string> = {
  FRONT: "c1",
  BACK: "c2",
  "LEFT SLEEVE": "c3",
  "RIGHT SLEEVE": "c4",
  NECK: "c5",
};

export function pieceColorsToCustomizePanels(
  base: CustomizePanel[],
  pieceColors: PieceColors,
  colorMode: "solid" | "gradient",
  fabricGradient: FabricGradient,
): CustomizePanel[] {
  const angle = 90;

  return base.map((panel) => {
    const pieceId = ELEMENT_TO_PIECE[panel.label];
    const gradient = pieceId ? gradientForPiece(fabricGradient, pieceId) : null;
    const stops = gradient ? sortGradientStops(gradient.stops) : [];
    const g0 = stops[0]?.color ?? "#ffffff";
    const g1 = stops[stops.length - 1]?.color ?? "#ffffff";
    const color = pieceId ? pieceColors[pieceId] : panel.color1;
    // Gradient only on front/back; sleeves + neck stay solid.
    if (
      colorMode === "gradient" &&
      pieceId &&
      pieceUsesFabricGradient(pieceId) && gradient
    ) {
      return {
        ...panel,
        color1: g0,
        color2: g1,
        isGradient: true,
        gradientAngle: angle,
        isPattern: false,
      };
    }
    return {
      ...panel,
      color1: color,
      color2: color,
      isGradient: false,
      isPattern: false,
    };
  });
}

export function panelIdForElement(elementName: string): string | null {
  return PANEL_ID_BY_ELEMENT[elementName] ?? null;
}