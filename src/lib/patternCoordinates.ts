import {
  MM_PER_CM,
  PATTERN_PIECES,
  patternSvgMetrics,
  PX_PER_CM,
} from "@/components/editor/sewing-pattern/patternData";
import {
  pieceLayoutSizeMm,
  pieceLocalToSheetMm,
  sheetMmToPieceLocal,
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
) {
  const metrics = patternSvgMetrics();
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

export function hitTestPiece(xMm: number, yMm: number): PatternPieceId | null {
  for (const piece of PATTERN_PIECES) {
    const x = piece.xCm * MM_PER_CM;
    const y = piece.yCm * MM_PER_CM;
    const { widthMm: w, heightMm: h } = pieceLayoutSizeMm(piece);
    if (xMm >= x && xMm <= x + w && yMm >= y && yMm <= y + h) {
      const local = sheetMmToPieceLocal(piece, xMm, yMm);
      if (local) return piece.id as PatternPieceId;
    }
  }
  return null;
}

export function pieceOriginMm(pieceId: PatternPieceId): {
  xMm: number;
  yMm: number;
} | null {
  const piece = PATTERN_PIECES.find((p) => p.id === pieceId);
  if (!piece) return null;
  return { xMm: piece.xCm * MM_PER_CM, yMm: piece.yCm * MM_PER_CM };
}

export function globalMmToPieceLocal(
  pieceId: PatternPieceId,
  xMm: number,
  yMm: number,
): { xMm: number; yMm: number } | null {
  const piece = PATTERN_PIECES.find((p) => p.id === pieceId);
  if (!piece) return null;
  return sheetMmToPieceLocal(piece, xMm, yMm);
}

export function pieceLocalToGlobalMm(
  pieceId: PatternPieceId,
  localXMm: number,
  localYMm: number,
): { xMm: number; yMm: number } | null {
  const piece = PATTERN_PIECES.find((p) => p.id === pieceId);
  if (!piece) return null;
  return pieceLocalToSheetMm(piece, localXMm, localYMm);
}

export function piecePrintableBoundsMm(pieceId: PatternPieceId) {
  const piece = PATTERN_PIECES.find((p) => p.id === pieceId);
  if (!piece) return { widthMm: 100, heightMm: 100 };
  return {
    widthMm: piece.widthCm * MM_PER_CM,
    heightMm: piece.heightCm * MM_PER_CM,
  };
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
  const hit = hitTestPiece(xMm, yMm);
  if (hit) return hit;

  let best: PatternPieceId = fallback;
  let bestDist = Infinity;
  for (const piece of PATTERN_PIECES) {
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