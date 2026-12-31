import type { PatternPieceId } from "@/lib/designDocument";

export const REGION_MAP_SIZE = 1024;
export const DESIGN_TEXTURE_SIZE_DESKTOP = 4096;
export const DESIGN_TEXTURE_SIZE_MOBILE = 2048;

export const UV_JUMP_THRESHOLD = 0.12;

/** Extra UV rotation when placing on a panel (radians). */
export const REGION_ANGLE: Record<string, number> = {
  FRONT: 0,
  BACK: 0,
  "LEFT SLEEVE": 0,
  "RIGHT SLEEVE": 0,
  NECK: 0,
};

/**
 * Layout SVG ElementNames follow mesh +X = “RIGHT SLEEVE”, but pattern
 * sleeve-left/right are wearer’s left/right — cross-map so they stay aligned.
 */
export const ELEMENT_TO_PIECE: Record<string, PatternPieceId> = {
  FRONT: "front",
  BACK: "back",
  "LEFT SLEEVE": "sleeve-right",
  "RIGHT SLEEVE": "sleeve-left",
  NECK: "neck-rib",
};

export const PIECE_TO_ELEMENT: Partial<Record<PatternPieceId, string>> = {
  front: "FRONT",
  back: "BACK",
  "sleeve-left": "RIGHT SLEEVE",
  "sleeve-right": "LEFT SLEEVE",
  "neck-rib": "NECK",
};

/** Bump when `public/uv/model_R_neck_shirt_uv.svg` changes (cache-bust). */
export const R_NECK_SHIRT_UV_LAYOUT_REV = 8;

export const R_NECK_SHIRT_UV_CONFIG = {
  printMesh: "shirt",
  uvLayoutSvg: `/uv/model_R_neck_shirt_uv.svg?v=${R_NECK_SHIRT_UV_LAYOUT_REV}`,
} as const;