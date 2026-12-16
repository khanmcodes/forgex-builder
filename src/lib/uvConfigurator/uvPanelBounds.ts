import type { PatternPieceId } from "@/lib/designDocument";
import type { PieceUvWindow } from "@/lib/printUvCalibration";

/**
 * Panel UV bounds — must stay in sync with `public/uv/model_R_neck_shirt_uv.svg`
 * (regenerate via `node scripts/generate-uv-layout-svg.mjs`).
 */
export const R_NECK_SHIRT_SVG_PANELS: Record<
  string,
  PieceUvWindow & { elementName: string }
> = {
  c1: {
    elementName: "FRONT",
    u0: 0.05733499675989151,
    v0: 0.2608559727668762,
    u1: 0.15249700844287872,
    v1: 0.4531397819519043,
  },
  c2: {
    elementName: "BACK",
    u0: 0.05854851007461548,
    v0: 0.4801771640777588,
    u1: 0.1527305543422699,
    v1: 0.7164435386657715,
  },
  c3: {
    elementName: "LEFT SLEEVE",
    /** Front/outer arm island — not the back-heavy V≈0.065–0.26 AABB. */
    u0: 0.016208790242671967,
    v0: 0.1,
    u1: 0.09068343043327332,
    v1: 0.2,
  },
  c4: {
    elementName: "RIGHT SLEEVE",
    u0: 0.124983,
    v0: 0.0648697018623352,
    u1: 0.2081683725118637,
    v1: 0.244741,
  },
  c5: {
    elementName: "NECK",
    u0: 0.019785985350608826,
    v0: 0.02251875400543213,
    u1: 0.18498913943767548,
    v1: 0.12,
  },
};

const PIECE_TO_SVG_ID: Record<PatternPieceId, keyof typeof R_NECK_SHIRT_SVG_PANELS> =
  {
    front: "c1",
    back: "c2",
    "sleeve-left": "c3",
    "sleeve-right": "c4",
    "neck-rib": "c5",
  };

export function pieceUvWindowFromSvgLayout(
  pieceId: PatternPieceId,
): PieceUvWindow | null {
  const panelId = PIECE_TO_SVG_ID[pieceId];
  if (!panelId) return null;
  const p = R_NECK_SHIRT_SVG_PANELS[panelId];
  return { u0: p.u0, v0: p.v0, u1: p.u1, v1: p.v1 };
}