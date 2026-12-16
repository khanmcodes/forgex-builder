import {
  MM_PER_CM,
  PATTERN_PIECES,
} from "@/components/editor/sewing-pattern/patternData";
import type { PatternPieceId } from "@/lib/designDocument";
import {
  sleeveUvFlipU,
  sleeveUvFlipV,
  sleeveUsesSwappedUvAxes,
} from "@/lib/uvConfigurator/pieceSleeveUvAxes";
import { pieceLocalUToNormalized } from "@/lib/uvConfigurator/pieceUvMapping";
import { pieceUvWindowForGarment } from "@/lib/uvConfigurator/pieceUvWindowsFromSvg";

/** UV window on the garment texture atlas (0–1). */
export type PieceUvWindow = {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
};

export const R_NECK_SHIRT_INTERIOR_ATLAS: PieceUvWindow = {
  u0: 0.03186183422803879,
  v0: 0.17887979745864868,
  u1: 0.6856435537338257,
  v1: 0.9818900227546692,
};

function pieceUvExterior(
  modelId: string,
  pieceId: PatternPieceId,
): PieceUvWindow | null {
  void modelId;
  return pieceUvWindowForGarment(pieceId);
}

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

/**
 * Map layer rect (piece-local mm) → UV rectangle on the GLB atlas.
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
  if (!piece) return null;

  if (options?.side === "inside") {
    const atlas = R_NECK_SHIRT_INTERIOR_ATLAS;
    const pieceW = piece.widthCm * MM_PER_CM;
    const pieceH = piece.heightCm * MM_PER_CM;
    const lu0 = clamp01(transform.xMm / pieceW);
    const lu1 = clamp01((transform.xMm + transform.widthMm) / pieceW);
    const lv0 = clamp01(transform.yMm / pieceH);
    const lv1 = clamp01((transform.yMm + transform.heightMm) / pieceH);
    const du = atlas.u1 - atlas.u0;
    const dv = atlas.v1 - atlas.v0;
    return {
      u0: atlas.u0 + lu0 * du,
      u1: atlas.u0 + lu1 * du,
      v0: atlas.v0 + lv0 * dv,
      v1: atlas.v0 + lv1 * dv,
    };
  }

  const window = pieceUvExterior(modelId, pieceId);
  if (!window) return null;

  const pieceW = piece.widthCm * MM_PER_CM;
  const pieceH = piece.heightCm * MM_PER_CM;
  const du = window.u1 - window.u0;
  const dv = window.v1 - window.v0;

  /**
   * Sleeves: pattern X↔UV V and pattern Y↔UV U (island is 90° vs body).
   * No SVG change — mapping only.
   */
  if (sleeveUsesSwappedUvAxes(pieceId)) {
    let lu0 = transform.yMm / pieceH;
    let lu1 = (transform.yMm + transform.heightMm) / pieceH;
    let lv0 = transform.xMm / pieceW;
    let lv1 = (transform.xMm + transform.widthMm) / pieceW;
    if (sleeveUvFlipU(pieceId)) {
      const a = 1 - lu1;
      const b = 1 - lu0;
      lu0 = a;
      lu1 = b;
    }
    if (sleeveUvFlipV(pieceId)) {
      const a = 1 - lv1;
      const b = 1 - lv0;
      lv0 = a;
      lv1 = b;
    }
    lu0 = clamp01(lu0);
    lu1 = clamp01(lu1);
    lv0 = clamp01(lv0);
    lv1 = clamp01(lv1);
    return {
      u0: window.u0 + Math.min(lu0, lu1) * du,
      u1: window.u0 + Math.max(lu0, lu1) * du,
      v0: window.v0 + Math.min(lv0, lv1) * dv,
      v1: window.v0 + Math.max(lv0, lv1) * dv,
    };
  }

  const { lu0: lu0raw, lu1: lu1raw } = pieceLocalUToNormalized(
    pieceId,
    transform.xMm,
    transform.widthMm,
    pieceW,
  );
  const lu0 = clamp01(lu0raw);
  const lu1 = clamp01(lu1raw);
  const lv0 = clamp01(transform.yMm / pieceH);
  const lv1 = clamp01((transform.yMm + transform.heightMm) / pieceH);

  return {
    u0: window.u0 + Math.min(lu0, lu1) * du,
    u1: window.u0 + Math.max(lu0, lu1) * du,
    v0: window.v0 + Math.min(lv0, lv1) * dv,
    v1: window.v0 + Math.max(lv0, lv1) * dv,
  };
}

export function getPieceUvWindow(
  modelId: string,
  pieceId: PatternPieceId,
  side: "outside" | "inside" = "outside",
): PieceUvWindow | null {
  if (side === "inside") return R_NECK_SHIRT_INTERIOR_ATLAS;
  return pieceUvExterior(modelId, pieceId);
}