import {
  MM_PER_CM,
  PATTERN_PIECES,
} from "@/components/editor/sewing-pattern/patternData";
import type { PatternPieceId } from "@/lib/designDocument";

/** UV window on the garment texture atlas (0–1). */
export type PieceUvWindow = {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
};

/** Legacy single-atlas fit (full pattern sheet in one island). */
export const R_NECK_SHIRT_EXTERIOR_ATLAS: PieceUvWindow = {
  u0: 0.016208790242671967,
  v0: 0.02251875400543213,
  u1: 0.2081683725118637,
  v1: 0.7164435386657715,
};

export const R_NECK_SHIRT_INTERIOR_ATLAS: PieceUvWindow = {
  u0: 0.03186183422803879,
  v0: 0.17887979745864868,
  u1: 0.6856435537338257,
  v1: 0.9818900227546692,
};

/**
 * Per-piece UV bounds on `shirt` mesh (exterior).
 * Sampled from `model_R_neck_shirt2.glb` — layer-local 0–1 maps into this window.
 */
export const R_NECK_SHIRT_PIECE_UV_EXTERIOR: Record<
  PatternPieceId,
  PieceUvWindow
> = {
  /** Tight island on `shirt` exterior (avoids mapping the pattern into back/overlap UV). */
  front: {
    u0: 0.05733499675989151,
    v0: 0.2608559727668762,
    u1: 0.15249700844287872,
    v1: 0.4531397819519043,
  },
  back: {
    u0: 0.026008032262325287,
    v0: 0.06481540203094482,
    u1: 0.19586484134197235,
    v1: 0.7164435386657715,
  },
  /**
   * Primary left-sleeve island only (V below ~0.26). The old window reached into the
   * front body V band (≈0.26–0.45), so baked text landed on the chest.
   */
  "sleeve-left": {
    u0: 0.016208790242671967,
    v0: 0.06481540203094482,
    u1: 0.09460308402776718,
    v1: 0.25922268629074097,
  },
  "sleeve-right": {
    u0: 0.12498335540294647,
    v0: 0.0710759162902832,
    u1: 0.2081683725118637,
    v1: 0.2447414994239807,
  },
  "neck-rib": {
    u0: 0.01978592574596405,
    v0: 0.02251875400543213,
    u1: 0.18498913943767548,
    v1: 0.5100051164627075,
  },
};

function pieceUvExterior(
  modelId: string,
  pieceId: PatternPieceId,
): PieceUvWindow | null {
  void modelId;
  return R_NECK_SHIRT_PIECE_UV_EXTERIOR[pieceId] ?? null;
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

  const lu0 = clamp01(transform.xMm / pieceW);
  const lu1 = clamp01((transform.xMm + transform.widthMm) / pieceW);
  const lv0 = clamp01(transform.yMm / pieceH);
  const lv1 = clamp01((transform.yMm + transform.heightMm) / pieceH);

  const du = window.u1 - window.u0;
  const dv = window.v1 - window.v0;

  return {
    u0: window.u0 + lu0 * du,
    u1: window.u0 + lu1 * du,
    v0: window.v0 + lv0 * dv,
    v1: window.v0 + lv1 * dv,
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