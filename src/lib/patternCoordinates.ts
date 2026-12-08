import {
  MM_PER_CM,
  PATTERN_PIECES,
  patternSvgMetrics,
  PX_PER_CM,
} from "@/components/editor/sewing-pattern/patternData";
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
    const w = piece.widthCm * MM_PER_CM;
    const h = piece.heightCm * MM_PER_CM;
    if (xMm >= x && xMm <= x + w && yMm >= y && yMm <= y + h) {
      return piece.id as PatternPieceId;
    }
  }
  return null;
}

export function globalMmToPieceLocal(
  pieceId: PatternPieceId,
  xMm: number,
  yMm: number,
): { xMm: number; yMm: number } | null {
  const piece = PATTERN_PIECES.find((p) => p.id === pieceId);
  if (!piece) return null;
  const ox = piece.xCm * MM_PER_CM;
  const oy = piece.yCm * MM_PER_CM;
  return { xMm: xMm - ox, yMm: yMm - oy };
}

export function piecePrintableBoundsMm(pieceId: PatternPieceId) {
  const piece = PATTERN_PIECES.find((p) => p.id === pieceId);
  if (!piece) return { widthMm: 100, heightMm: 100 };
  return {
    widthMm: piece.widthCm * MM_PER_CM,
    heightMm: piece.heightCm * MM_PER_CM,
  };
}