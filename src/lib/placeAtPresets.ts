import type { PatternPieceId, PrintTransform } from "@/lib/designDocument";
import { PATTERN_PIECES, MM_PER_CM } from "@/components/editor/sewing-pattern/patternData";

export type PlaceAtPreset = {
  id: string;
  label: string;
  pieceId: PatternPieceId;
  /** Centre of the layer as fractions of piece width/height (0–1). */
  cx: number;
  cy: number;
};

/** BlankBuilder-style quick placements. */
export const PLACE_AT_PRESETS: PlaceAtPreset[] = [
  { id: "chest", label: "Chest", pieceId: "front", cx: 0.5, cy: 0.3 },
  {
    id: "left-chest",
    label: "Left chest logo",
    pieceId: "front",
    cx: 0.28,
    cy: 0.28,
  },
  {
    id: "front-bottom",
    label: "Front bottom",
    pieceId: "front",
    cx: 0.5,
    cy: 0.82,
  },
  { id: "back", label: "Back", pieceId: "back", cx: 0.5, cy: 0.35 },
  {
    id: "back-neck",
    label: "Back neck",
    pieceId: "back",
    cx: 0.5,
    cy: 0.12,
  },
  {
    id: "sleeve-right",
    label: "Right sleeve",
    pieceId: "sleeve-right",
    cx: 0.5,
    cy: 0.45,
  },
  {
    id: "sleeve-left",
    label: "Left sleeve",
    pieceId: "sleeve-left",
    cx: 0.5,
    cy: 0.45,
  },
  {
    id: "label",
    label: "Label",
    pieceId: "neck-back",
    cx: 0.5,
    cy: 0.5,
  },
  {
    id: "printed-label",
    label: "Printed label",
    pieceId: "neck-front",
    cx: 0.5,
    cy: 0.5,
  },
];

/** Reposition a transform so its centre lands on a place-at preset. */
export function transformForPlaceAt(
  transform: PrintTransform,
  preset: PlaceAtPreset,
): { pieceId: PatternPieceId; transform: PrintTransform } {
  const piece = PATTERN_PIECES.find((p) => p.id === preset.pieceId);
  const pw = (piece?.widthCm ?? 53) * MM_PER_CM;
  const ph = (piece?.heightCm ?? 73) * MM_PER_CM;
  const cx = pw * preset.cx;
  const cy = ph * preset.cy;
  return {
    pieceId: preset.pieceId,
    transform: {
      ...transform,
      xMm: cx - transform.widthMm / 2,
      yMm: cy - transform.heightMm / 2,
    },
  };
}
