import type { PrintLayer } from "@/lib/designDocument";

export type CustomizePanel = {
  id: string;
  label: string;
  color1: string;
  color2: string;
  isGradient: boolean;
  gradientAngle: number;
  gradientTranslate: number;
  isPattern: boolean;
  pattern: string | null;
  patternColor: string;
  patternColors: string[];
  patternScale: number;
  patternAngle: number;
};

export type UvDecalType = "text" | "logo";

export type UvDecal = {
  id: string;
  type: UvDecalType;
  /** UV centre 0–1 */
  u: number;
  v: number;
  /** Layer box height in UV space (0–1). */
  h: number;
  /** Layer box width in UV space (0–1). */
  w?: number;
  /** Piece UV island — mask overhang without shrinking the decal. */
  clip?: { u0: number; v0: number; u1: number; v1: number };
  /** Artwork and its original sewing-pattern coordinates, before UV rotation. */
  layer: PrintLayer;
  sheetRotation: number;
  /** Radians */
  rot: number;
  /** Applied after pattern rotation to fit an anisotropic UV island. */
  scaleV?: number;
  scaleU?: number;
  region?: string | null;
};

export type UvModelConfig = {
  printMesh: string;
  /** Pre-parsed atlases do not require a runtime SVG fetch. */
  uvLayoutSvg: string | null;
  /** Optional per-mesh tint for non-print accessories */
  accessoryColors?: Record<string, string>;
};

export type RegionMapData = {
  canvas: HTMLCanvasElement;
  size: number;
  labelsByRgb: Map<string, string>;
};