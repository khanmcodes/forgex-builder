import type { PatternPieceId } from "@/lib/designDocument";

/**
 * Piece-local normalised coords (0–1) → atlas UV. Derived from mesh analysis
 * (`model_R_neck_shirt.glb`): back body shares the island at V≈0.48–0.72 but
 * U runs opposite to the sewing-pattern X axis vs the front.
 */
export const PIECE_UV_FLIP_U: Partial<Record<PatternPieceId, boolean>> = {
  back: true,
};

export function pieceLocalUToNormalized(
  pieceId: PatternPieceId,
  xMm: number,
  widthMm: number,
  pieceWidthMm: number,
): { lu0: number; lu1: number } {
  const lu0 = xMm / pieceWidthMm;
  const lu1 = (xMm + widthMm) / pieceWidthMm;
  if (PIECE_UV_FLIP_U[pieceId]) {
    return { lu0: 1 - lu1, lu1: 1 - lu0 };
  }
  return { lu0, lu1 };
}

export function normalizedUToPieceX(
  pieceId: PatternPieceId,
  lu: number,
  widthMm: number,
  pieceWidthMm: number,
): number {
  const local = PIECE_UV_FLIP_U[pieceId] ? 1 - lu : lu;
  return local * pieceWidthMm - widthMm / 2;
}