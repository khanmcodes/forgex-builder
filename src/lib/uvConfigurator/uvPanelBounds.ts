import type { PatternPieceId } from "@/lib/designDocument";
import type { PieceUvWindow } from "@/lib/printUvCalibration";

/**
 * Panel UV bounds — must stay in sync with `public/uv/model_R_neck_shirt_uv.svg`
 * (regenerate via `node scripts/generate-uv-layout-svg.mjs`).
 *
 * FRONT includes the yoke/shoulder strips above the torso island so those
 * regions colour with the front piece.
 */
export const R_NECK_SHIRT_SVG_PANELS: Record<
  string,
  PieceUvWindow & { elementName: string }
> = {
  c1: {
    elementName: "FRONT",
    u0: 0.02761,
    v0: 0.226409,
    u1: 0.184073,
    v1: 0.45314,
  },
  c2: {
    elementName: "BACK",
    u0: 0.027191,
    v0: 0.480177,
    u1: 0.186375,
    v1: 0.716444,
  },
  // Mesh −X / +X islands (wearer’s right / left). SVG ElementNames historically
  // swapped viewer vs wearer — piece mapping below corrects sewing ↔ 3D.
  c3: {
    elementName: "LEFT SLEEVE",
    u0: 0.016209,
    v0: 0.06634,
    u1: 0.100918,
    v1: 0.191009,
  },
  c4: {
    elementName: "RIGHT SLEEVE",
    u0: 0.123894,
    v0: 0.066285,
    u1: 0.208168,
    v1: 0.190954,
  },
  c5: {
    elementName: "NECK",
    u0: 0.019786,
    v0: 0.022519,
    u1: 0.184989,
    v1: 0.034944,
  },
};

/**
 * Mesh +X is the wearer’s left arm, +X cluster was tagged “RIGHT SLEEVE” in
 * the layout SVG — map pattern pieces to the opposite SVG panel so sewing
 * “Right sleeve” paints the wearer’s right arm (−X / c3).
 */
const PIECE_TO_SVG_ID: Partial<Record<PatternPieceId, keyof typeof R_NECK_SHIRT_SVG_PANELS>> =
  {
    front: "c1",
    back: "c2",
    "sleeve-left": "c4",
    "sleeve-right": "c3",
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
