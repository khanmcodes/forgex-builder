import type { PatternPieceId } from "@/lib/designDocument";

/**
 * How much the sewing-pattern *layout* rotates prints for display (° CW).
 * 3D UV paint applies the same so the shirt matches the pattern editor.
 * Does not change pattern data or SVG — preview compositor only.
 */
const PATTERN_SHEET_ROTATION_DEG: Partial<Record<PatternPieceId, number>> = {
  /**
   * Signs follow wearer L/R after UV panel cross-map (sewing right → mesh −X
   * island). Flipping these vs the pre-swap values keeps text upright on-arm.
   */
  "hood-left": -90,
  "hood-right": 90,
  "sleeve-left": 90,
  "sleeve-right": -90,
};

export function patternSheetRotationDegFor3d(
  pieceId: PatternPieceId,
): number {
  return PATTERN_SHEET_ROTATION_DEG[pieceId] ?? 0;
}