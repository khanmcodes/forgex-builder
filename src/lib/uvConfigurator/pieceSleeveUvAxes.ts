import type { PatternPieceId } from "@/lib/designDocument";
import type { PieceUvWindow } from "@/lib/printUvCalibration";

/** Sleeve UV islands are rotated 90° vs pattern X/Y — swap axes for 3D only. */
export function sleeveUsesSwappedUvAxes(pieceId: PatternPieceId): boolean {
  return pieceId === "sleeve-left" || pieceId === "sleeve-right";
}

/**
 * Per-sleeve UV axis flips after the X↔V / Y↔U swap.
 * Left sleeve UV winds opposite the right along both U (cuff↔shoulder) and V
 * (front↔back of arm).
 */
export function sleeveUvFlipU(pieceId: PatternPieceId): boolean {
  return pieceId === "sleeve-left";
}

export function sleeveUvFlipV(pieceId: PatternPieceId): boolean {
  return pieceId === "sleeve-left";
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
