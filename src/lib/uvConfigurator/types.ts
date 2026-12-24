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
  /** Text cap height in UV (mm-accurate); defaults to `h` when omitted. */
  textHeightUv?: number;
  boxHeightMm?: number;
  fontSize?: number;
  lineHeight?: number;
  /** Pattern-space letter spacing (mm), same as SVG `letter-spacing`. */
  letterSpacing?: number;
  align?: "left" | "center" | "right";
  uppercase?: boolean;
  italic?: boolean;
  /** Radians */
  rot: number;
  /** Applied after pattern rotation to fit an anisotropic UV island. */
  scaleV?: number;
  scaleU?: number;
  region?: string | null;
  text?: string;
  font?: string;
  fontWeight?: string | number;
  color?: string;
  strokeColor?: string;
  bgColor?: string;
  src?: string;
  mirrored?: boolean;
};

export type UvModelConfig = {
  printMesh: string;
  uvLayoutSvg: string;
  /** Optional per-mesh tint for non-print accessories */
  accessoryColors?: Record<string, string>;
};

export type RegionMapData = {
  canvas: HTMLCanvasElement;
  size: number;
  labelsByRgb: Map<string, string>;
};