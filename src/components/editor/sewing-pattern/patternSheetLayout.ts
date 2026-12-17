import type { PatternPieceData } from "./patternData";
import { MM_PER_CM } from "./patternData";

export function pieceSheetRotationDeg(piece: PatternPieceData): number {
  void piece;
  return 0;
}

export function pieceLogicalSizeMm(piece: PatternPieceData) {
  return {
    widthMm: piece.widthCm * MM_PER_CM,
    heightMm: piece.heightCm * MM_PER_CM,
  };
}

/** Axis-aligned bounds of the piece on the layout sheet (mm). */
export function pieceLayoutSizeMm(piece: PatternPieceData) {
  const { widthMm, heightMm } = pieceLogicalSizeMm(piece);
  const rot = pieceSheetRotationDeg(piece);
  if (rot === 90 || rot === 270) {
    return { widthMm: heightMm, heightMm: widthMm };
  }
  return { widthMm, heightMm };
}

export function pieceOriginMm(piece: PatternPieceData) {
  return { xMm: piece.xCm * MM_PER_CM, yMm: piece.yCm * MM_PER_CM };
}

/** Unrotated print coordinates → global pattern mm. */
export function pieceLocalToSheetMm(
  piece: PatternPieceData,
  localX: number,
  localY: number,
): { xMm: number; yMm: number } {
  const { xMm: ox, yMm: oy } = pieceOriginMm(piece);
  const rot = pieceSheetRotationDeg(piece);
  const { widthMm: lw } = pieceLogicalSizeMm(piece);
  if (rot === 90) {
    return { xMm: ox + localY, yMm: oy + (lw - localX) };
  }
  if (rot === 270) {
    const { widthMm: layoutW } = pieceLayoutSizeMm(piece);
    return { xMm: ox + (layoutW - localY), yMm: oy + localX };
  }
  if (rot === 180) {
    const { widthMm: layoutW, heightMm: layoutH } = pieceLayoutSizeMm(piece);
    return { xMm: ox + (layoutW - localX), yMm: oy + (layoutH - localY) };
  }
  return { xMm: ox + localX, yMm: oy + localY };
}

/**
 * Global pattern mm → piece-local print coordinates.
 * Allows points outside the piece AABB so prints can overhang (masked by clip).
 */
export function sheetMmToPieceLocal(
  piece: PatternPieceData,
  xMm: number,
  yMm: number,
): { xMm: number; yMm: number } | null {
  const { xMm: ox, yMm: oy } = pieceOriginMm(piece);
  const sx = xMm - ox;
  const sy = yMm - oy;
  const { widthMm: layoutW, heightMm: layoutH } = pieceLayoutSizeMm(piece);

  const rot = pieceSheetRotationDeg(piece);
  const { widthMm: lw, heightMm: lh } = pieceLogicalSizeMm(piece);
  if (rot === 90) {
    return { xMm: lw - sy, yMm: sx };
  }
  if (rot === 270) {
    return { xMm: sy, yMm: lh - sx };
  }
  if (rot === 180) {
    return { xMm: layoutW - sx, yMm: layoutH - sy };
  }
  return { xMm: sx, yMm: sy };
}

/** True when a sheet point lies inside the piece’s axis-aligned layout box. */
export function sheetPointInPieceLayout(
  piece: PatternPieceData,
  xMm: number,
  yMm: number,
): boolean {
  const { xMm: ox, yMm: oy } = pieceOriginMm(piece);
  const sx = xMm - ox;
  const sy = yMm - oy;
  const { widthMm: layoutW, heightMm: layoutH } = pieceLayoutSizeMm(piece);
  return sx >= 0 && sy >= 0 && sx <= layoutW && sy <= layoutH;
}

/** SVG `transform` for print layers in piece-local space. */
export function pieceSheetGroupTransform(
  piece: PatternPieceData,
  ox: number,
  oy: number,
): string {
  const rot = pieceSheetRotationDeg(piece);
  const { widthMm: lw } = pieceLogicalSizeMm(piece);
  if (rot === 90) return `translate(${ox}, ${oy + lw}) rotate(-90)`;
  if (rot === 270) {
    const { widthMm: layoutW } = pieceLayoutSizeMm(piece);
    return `translate(${ox + layoutW}, ${oy}) rotate(90)`;
  }
  if (rot === 180) {
    const { widthMm: layoutW, heightMm: layoutH } = pieceLayoutSizeMm(piece);
    return `translate(${ox + layoutW}, ${oy + layoutH}) rotate(180)`;
  }
  return `translate(${ox}, ${oy})`;
}