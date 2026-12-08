import {
  MM_PER_CM,
  PATTERN_PIECES,
  patternPrintSheetBoundsMm,
} from "@/components/editor/sewing-pattern/patternData";
import type { PatternPieceId } from "@/lib/designDocument";

/** UV window on the garment texture atlas (0–1). */
export type PieceUvWindow = {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
};

/** Measured from `public/models/model_R_neck_shirt.glb` exterior (`shirt`) mesh. */
export const R_NECK_SHIRT_EXTERIOR_ATLAS: PieceUvWindow = {
  u0: 0.016208790242671967,
  v0: 0.02251875400543213,
  u1: 0.2081683725118637,
  v1: 0.7164435386657715,
};

/** Measured from the `interior` mesh (inside shell when present). */
export const R_NECK_SHIRT_INTERIOR_ATLAS: PieceUvWindow = {
  u0: 0.03186183422803879,
  v0: 0.17887979745864868,
  u1: 0.6856435537338257,
  v1: 0.9818900227546692,
};

function exteriorAtlasForModel(_modelId: string): PieceUvWindow | null {
  return R_NECK_SHIRT_EXTERIOR_ATLAS;
}

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

function mapSheetNormToAtlas(
  nu0: number,
  nu1: number,
  nv0: number,
  nv1: number,
  atlas: PieceUvWindow,
) {
  const du = atlas.u1 - atlas.u0;
  const dv = atlas.v1 - atlas.v0;
  return {
    u0: atlas.u0 + Math.min(nu0, nu1) * du,
    u1: atlas.u0 + Math.max(nu0, nu1) * du,
    v0: atlas.v0 + Math.min(nv0, nv1) * dv,
    v1: atlas.v0 + Math.max(nv0, nv1) * dv,
  };
}

/**
 * Map layer rect (piece-local mm) → UV on GLB atlas.
 * Piece footprint on the 2D sheet is nested, then layer position within the piece.
 */
export function uvRectForLayer(
  pieceId: PatternPieceId,
  transform: {
    xMm: number;
    yMm: number;
    widthMm: number;
    heightMm: number;
  },
  modelId: string,
  options?: { side?: "outside" | "inside" },
) {
  const piece = PATTERN_PIECES.find((p) => p.id === pieceId);
  const atlas =
    options?.side === "inside"
      ? R_NECK_SHIRT_INTERIOR_ATLAS
      : exteriorAtlasForModel(modelId);
  if (!piece || !atlas) return null;

  const sheet = patternPrintSheetBoundsMm();
  if (sheet.width <= 0 || sheet.height <= 0) return null;

  const pieceX = piece.xCm * MM_PER_CM;
  const pieceY = piece.yCm * MM_PER_CM;
  const pieceW = piece.widthCm * MM_PER_CM;
  const pieceH = piece.heightCm * MM_PER_CM;

  const pieceNu0 = (pieceX - sheet.minX) / sheet.width;
  const pieceNu1 = (pieceX + pieceW - sheet.minX) / sheet.width;
  const pieceNv0 = (pieceY - sheet.minY) / sheet.height;
  const pieceNv1 = (pieceY + pieceH - sheet.minY) / sheet.height;

  const lu0 = clamp01(transform.xMm / pieceW);
  const lu1 = clamp01((transform.xMm + transform.widthMm) / pieceW);
  const lv0 = clamp01(transform.yMm / pieceH);
  const lv1 = clamp01((transform.yMm + transform.heightMm) / pieceH);

  const nu0 = pieceNu0 + lu0 * (pieceNu1 - pieceNu0);
  const nu1 = pieceNu0 + lu1 * (pieceNu1 - pieceNu0);
  const nv0 = pieceNv0 + lv0 * (pieceNv1 - pieceNv0);
  const nv1 = pieceNv0 + lv1 * (pieceNv1 - pieceNv0);

  return mapSheetNormToAtlas(nu0, nu1, nv0, nv1, atlas);
}

export function getPieceUvWindow(
  modelId: string,
  pieceId: PatternPieceId,
): PieceUvWindow | null {
  void pieceId;
  return exteriorAtlasForModel(modelId);
}