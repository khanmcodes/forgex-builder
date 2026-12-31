import {
  MM_PER_CM,
  PATTERN_PIECES, ALL_PATTERN_PIECES, piecesForId,
  patternSvgMetrics,
} from "@/components/editor/sewing-pattern/patternData";
import {
  pieceLayoutSizeMm,
  pieceLocalToSheetMm,
  sheetMmToPieceLocal,
  sheetPointInPieceLayout,
} from "@/components/editor/sewing-pattern/patternSheetLayout";
import type { PatternPieceId } from "@/lib/designDocument";

export const PATTERN_RULER_INSET_LEFT = 28;
export const PATTERN_RULER_INSET_TOP = 24;

export function parseViewBox(viewBox: string) {
  const [minX, minY, width, height] = viewBox.split(/\s+/).map(Number);
  return { minX, minY, width, height };
}

export function screenToPatternMm(
  clientX: number,
  clientY: number,
  viewportRect: DOMRect,
  pan: { x: number; y: number },
  scale: number,
  pxPerCm: number,
  pieces = PATTERN_PIECES,
) {
  const metrics = patternSvgMetrics(pieces);
  const vb = parseViewBox(metrics.viewBox);
  const svgWidthPx = (metrics.widthMm / MM_PER_CM) * pxPerCm;
  const svgHeightPx = (metrics.heightMm / MM_PER_CM) * pxPerCm;

  const localX =
    (clientX - viewportRect.left - PATTERN_RULER_INSET_LEFT - pan.x) / scale;
  const localY =
    (clientY - viewportRect.top - PATTERN_RULER_INSET_TOP - pan.y) / scale;

  const nx = localX / svgWidthPx;
  const ny = localY / svgHeightPx;

  return {
    xMm: vb.minX + nx * vb.width,
    yMm: vb.minY + ny * vb.height,
  };
}

export function hitTestPiece(xMm: number, yMm: number, pieces = PATTERN_PIECES): PatternPieceId | null {
  for (const piece of pieces) {
    if (sheetPointInPieceLayout(piece, xMm, yMm)) {
      return piece.id as PatternPieceId;
    }
  }
  return null;
}

export function pieceOriginMm(pieceId: PatternPieceId): {
  xMm: number;
  yMm: number;
} | null {
  const piece = ALL_PATTERN_PIECES.find((p) => p.id === pieceId);
  if (!piece) return null;
  return { xMm: piece.xCm * MM_PER_CM, yMm: piece.yCm * MM_PER_CM };
}

export function globalMmToPieceLocal(
  pieceId: PatternPieceId,
  xMm: number,
  yMm: number,
): { xMm: number; yMm: number } | null {
  const piece = ALL_PATTERN_PIECES.find((p) => p.id === pieceId);
  if (!piece) return null;
  return sheetMmToPieceLocal(piece, xMm, yMm);
}

export function pieceLocalToGlobalMm(
  pieceId: PatternPieceId,
  localXMm: number,
  localYMm: number,
): { xMm: number; yMm: number } | null {
  const piece = ALL_PATTERN_PIECES.find((p) => p.id === pieceId);
  if (!piece) return null;
  return pieceLocalToSheetMm(piece, localXMm, localYMm);
}

export function piecePrintableBoundsMm(pieceId: PatternPieceId) {
  const piece = ALL_PATTERN_PIECES.find((p) => p.id === pieceId);
  if (!piece) return { widthMm: 100, heightMm: 100 };
  const { widthMm, heightMm } = pieceLayoutSizeMm(piece);
  return { widthMm, heightMm };
}

/**
 * Pick the piece under a global pattern point. Prefers the piece whose
 * interior contains the point; falls back to nearest piece centre.
 */
export function resolvePieceAtGlobalMm(
  xMm: number,
  yMm: number,
  fallback: PatternPieceId,
): PatternPieceId {
  const pieces = piecesForId(fallback);
  const hit = hitTestPiece(xMm, yMm, pieces);
  if (hit) return hit;

  let best: PatternPieceId = fallback;
  let bestDist = Infinity;
  for (const piece of pieces) {
    const ox = piece.xCm * MM_PER_CM;
    const oy = piece.yCm * MM_PER_CM;
    const { widthMm, heightMm } = pieceLayoutSizeMm(piece);
    const cx = ox + widthMm / 2;
    const cy = oy + heightMm / 2;
    const d = Math.hypot(xMm - cx, yMm - cy);
    if (d < bestDist) {
      bestDist = d;
      best = piece.id as PatternPieceId;
    }
  }
  return best;
}