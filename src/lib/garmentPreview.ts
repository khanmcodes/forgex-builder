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

/** Fit a full revolution around the garment's vertical axis at a fixed camera tilt. */
export function turntableDistance(
  width: number, height: number, depth: number,
  polar: number, tanHorizontal: number, tanVertical: number,
) {
  // Only the horizontal footprint sweeps a circle. Including height in the
  // radius reserves empty space above the shoulders and below the hem.
  const radius = Math.hypot(width, depth) / 2;
  const halfHeight = height / 2;
  const tilt = Math.abs(Math.cos(polar));
  const level = Math.sin(polar);
  const horizontal = tanHorizontal * 0.9;
  const vertical = tanVertical * 0.82;

  // Maximize depth + projected extent / field of view over every azimuth.
  const fitWidth = halfHeight * tilt + radius * Math.hypot(level, 1 / horizontal);
  const fitHeight = halfHeight * (tilt + level / vertical) + radius * (level + tilt / vertical);
  return Math.max(fitWidth, fitHeight);
}
