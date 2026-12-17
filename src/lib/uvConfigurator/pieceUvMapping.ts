import type { PatternPieceId } from "@/lib/designDocument";

/**
 * Piece-local normalised coords (0–1) → atlas UV.
 * Remap only when a piece’s mesh U runs opposite pattern X.
 */
export const PIECE_UV_FLIP_U: Partial<Record<PatternPieceId, boolean>> = {};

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