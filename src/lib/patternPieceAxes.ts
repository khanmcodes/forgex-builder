import type { PatternPieceId } from "@/lib/designDocument";

/**
 * Sewing-pattern editor axes: pattern Y is horizontal (ruler top), pattern X
 * is vertical (ruler left). Stored transforms stay X = horizontal mm, Y = vertical.
 */
export function patternAxesSwapXY(_pieceId?: PatternPieceId): boolean {
  return true;
}

export function storageLocalToPatternAxes(
  pieceId: PatternPieceId,
  xMm: number,
  yMm: number,
): { xMm: number; yMm: number } {
  if (!patternAxesSwapXY(pieceId)) return { xMm, yMm };
  return { xMm: yMm, yMm: xMm };
}

export function patternAxesToStorageLocal(
  pieceId: PatternPieceId,
  xMm: number,
  yMm: number,
): { xMm: number; yMm: number } {
  if (!patternAxesSwapXY(pieceId)) return { xMm, yMm };
  return { xMm: yMm, yMm: xMm };
}

/** Pattern-axis box (top-left + size) → stored transform space. */
export function patternBoxToStorageLocal(
  pieceId: PatternPieceId,
  xMm: number,
  yMm: number,
  widthMm: number,
  heightMm: number,
): { xMm: number; yMm: number; widthMm: number; heightMm: number } {
  const pos = patternAxesToStorageLocal(pieceId, xMm, yMm);
  if (!patternAxesSwapXY(pieceId)) {
    return { ...pos, widthMm, heightMm };
  }
  return {
    xMm: pos.xMm,
    yMm: pos.yMm,
    widthMm: heightMm,
    heightMm: widthMm,
  };
}