import type { PatternPieceId } from "@/lib/designDocument";
import type { PieceUvWindow } from "@/lib/printUvCalibration";

/**
 * Panel UV bounds — must stay in sync with `public/uv/model_R_neck_shirt_uv.svg`
 * (regenerate via `node scripts/generate-uv-layout-svg.mjs`).
 *
 * Derived from largest UV connected-component per 3D region (non-overlapping
 * AABBs). Sleeves are symmetric; neck is the low-V collar band only.
 */
export const R_NECK_SHIRT_SVG_PANELS: Record<
  string,
  PieceUvWindow & { elementName: string }
> = {
  c1: {
    elementName: "FRONT",
    u0: 0.02761,
    v0: 0.242782,
    u1: 0.184073,
    v1: 0.45314,
  },
  c2: {
    elementName: "BACK",
    u0: 0.027191,
    v0: 0.483112,
    u1: 0.186375,
    v1: 0.716444,
  },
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
