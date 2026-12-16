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
 * Left sleeve: prefer the outer/front arm island (V≈0.10–0.20). The older
 * V≈0.065–0.26 window was dominated by back-of-arm samples, so pattern
 * “top centre” painted behind the sleeve when viewed from the front.
 */
export const SLEEVE_UV_WINDOW_OVERRIDE: Partial<
  Record<PatternPieceId, PieceUvWindow>
> = {
  "sleeve-left": {
    u0: 0.016208790242671967,
    u1: 0.09068343043327332,
    v0: 0.1,
    v1: 0.2,
  },
};

export function sleeveUvWindowOverride(
  pieceId: PatternPieceId,
): PieceUvWindow | null {
  return SLEEVE_UV_WINDOW_OVERRIDE[pieceId] ?? null;
}
