/** Served from `public/models` (source of truth: `src/Models`). */
export const DEFAULT_GARMENT_GLB = "/models/model_R_neck_shirt.glb";

export type GarmentPreviewView = "front" | "back" | "right" | "left" | "collar";

export const PREVIEW_VIEW_AZIMUTH: Record<GarmentPreviewView, number> = {
  front: 0,
  collar: 0,
  back: Math.PI,
  right: -Math.PI / 2,
  left: Math.PI / 2,
};

export const PREVIEW_CAMERA = {
  fov: 46,
  /** Initial position; the framing director fits the selected garment part. */
  position: [0, 0, 5] as [number, number, number],
  polar: Math.PI / 2.15,
};

/** Padding around the garment when auto-framing (higher = more breathing room). */
export const PREVIEW_BOUNDS_MARGIN = 1;

/** World-space height after auto-normalize (keeps orbit limits and Bounds.fit stable). */
export const PREVIEW_TARGET_HEIGHT = 2.4;

export const PREVIEW_ORBIT = {
  minDistance: 0.35,
  maxDistance: 28,
} as const;