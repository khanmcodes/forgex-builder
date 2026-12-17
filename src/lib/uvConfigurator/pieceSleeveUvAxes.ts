import type { PatternPieceId } from "@/lib/designDocument";
import type { PieceUvWindow } from "@/lib/printUvCalibration";

/** Sleeve UV islands are rotated 90° vs pattern X/Y — swap axes for 3D only. */
export function sleeveUsesSwappedUvAxes(pieceId: PatternPieceId): boolean {
  return pieceId === "sleeve-left" || pieceId === "sleeve-right";
}

/**
 * Per-sleeve UV axis flips after the X↔V / Y↔U swap.
 * Avoid V flips — they mirror left/right on the sleeve vs the pattern.
 * U flip follows the −X sleeve island (wearer’s right / sewing right sleeve).
 */
export function sleeveUvFlipU(pieceId: PatternPieceId): boolean {
  return pieceId === "sleeve-right";
}

export function sleeveUvFlipV(_pieceId: PatternPieceId): boolean {
  return false;
}

/**
 * Optional per-piece UV window overrides. Prefer regenerating
 * `uvPanelBounds` / the layout SVG instead of hard-coding crops here —
 * cropped windows caused incomplete sleeve coverage and scale mismatch.
 */
export const SLEEVE_UV_WINDOW_OVERRIDE: Partial<
  Record<PatternPieceId, PieceUvWindow>
> = {};

export function sleeveUvWindowOverride(
  pieceId: PatternPieceId,
): PieceUvWindow | null {
  return SLEEVE_UV_WINDOW_OVERRIDE[pieceId] ?? null;
}
