import type { PatternPieceId } from "@/lib/designDocument";

/**
 * How much the sewing-pattern *layout* rotates prints for display (° CW).
 * 3D UV paint applies the same so the shirt matches the pattern editor.
 * Does not change pattern data or SVG — preview compositor only.
 */
const PATTERN_SHEET_ROTATION_DEG: Partial<Record<PatternPieceId, number>> = {
  /** Opposite sign: left sleeve UV winds opposite the right. */
  "sleeve-left": -90,
  "sleeve-right": 90,
};

export function patternSheetRotationDegFor3d(
  pieceId: PatternPieceId,
): number {
  return PATTERN_SHEET_ROTATION_DEG[pieceId] ?? 0;
}