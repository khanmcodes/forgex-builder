import type { PatternPieceId } from "@/lib/designDocument";

/** Sleeve UV islands are rotated 90° vs pattern X/Y — swap axes for 3D only. */
export function sleeveUsesSwappedUvAxes(pieceId: PatternPieceId): boolean {
  return pieceId === "sleeve-left" || pieceId === "sleeve-right";
}
