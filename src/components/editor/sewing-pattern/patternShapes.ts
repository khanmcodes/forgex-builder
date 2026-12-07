import type { PatternPieceData } from "./patternData";
import {
  mapNormalizedPatternPath,
  PATTERN_BACK_NORM,
  PATTERN_FRONT_NORM,
  PATTERN_NECK_BACK_NORM,
  PATTERN_NECK_FRONT_NORM,
  PATTERN_SLEEVE_LEFT_NORM,
  PATTERN_SLEEVE_RIGHT_NORM,
} from "./patternReferencePaths";

/** Piece outline paths in pattern space (1 unit = 1 mm). */
export function buildPiecePath(
  piece: PatternPieceData,
  x: number,
  y: number,
  w: number,
  h: number,
): string {
  switch (piece.id) {
    case "sleeve-right":
      return mapNormalizedPatternPath(PATTERN_SLEEVE_RIGHT_NORM, x, y, w, h);
    case "sleeve-left":
      return mapNormalizedPatternPath(PATTERN_SLEEVE_LEFT_NORM, x, y, w, h);
    case "front":
      return mapNormalizedPatternPath(PATTERN_FRONT_NORM, x, y, w, h);
    case "back":
      return mapNormalizedPatternPath(PATTERN_BACK_NORM, x, y, w, h);
    case "neck-front":
      return mapNormalizedPatternPath(PATTERN_NECK_FRONT_NORM, x, y, w, h);
    case "neck-back":
      return mapNormalizedPatternPath(PATTERN_NECK_BACK_NORM, x, y, w, h);
    default:
      if (piece.kind === "rib") return ribPath(x, y, w, h);
      return `M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + h} L ${x} ${y + h} Z`;
  }
}

function ribPath(x: number, y: number, w: number, h: number) {
  const r = Math.min(3, h * 0.35, w * 0.06);
  return [
    `M ${x + r} ${y}`,
    `L ${x + w - r} ${y}`,
    `Q ${x + w} ${y} ${x + w} ${y + r}`,
    `L ${x + w} ${y + h - r}`,
    `Q ${x + w} ${y + h} ${x + w - r} ${y + h}`,
    `L ${x + r} ${y + h}`,
    `Q ${x} ${y + h} ${x} ${y + h - r}`,
    `L ${x} ${y + r}`,
    `Q ${x} ${y} ${x + r} ${y}`,
    "Z",
  ].join(" ");
}