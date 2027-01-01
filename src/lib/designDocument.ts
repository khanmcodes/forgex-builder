import { ALL_PATTERN_PIECES } from "@/components/editor/sewing-pattern/patternData";

export type PrintSide = "outside" | "inside";

export type HoodiePieceId = (typeof import("@/components/editor/sewing-pattern/hoodiePattern").hoodie)[number]["id"];

export type PatternPieceId =
  | HoodiePieceId
  | "front"
  | "back"
  | "sleeve-left"
  | "sleeve-right"
  | "neck-rib";

export type PrintTransform = {
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  rotationDeg: number;
  opacity: number;
};

export type PrintLayerBase = {
  /** The designer accepted clipping at this placement. */
  allowOverhang?: boolean;
  locked?: boolean;
  backgroundColor?: string;
  backgroundOpacity?: number;
  sleeveSyncId?: string;
  id: string;
  name: string;
  side: PrintSide;
  pieceId: PatternPieceId;
  visible: boolean;
  zIndex: number;
  transform: PrintTransform;
  /** Horizontal mirror on the print (L↔R). */
  mirrored?: boolean;
};

export type ImagePrintLayer = PrintLayerBase & {
  type: "image";
  flippedVertical?: boolean;
  /** Visible rectangle in the original image, normalized before reflection. */
  crop?: { x: number; y: number; w: number; h: number };
  /** Radius as a percentage of the shorter edge (0–50). */
  cornerRadius?: number;
  src: string;
  naturalSize: { w: number; h: number };
};

/** Reflect the artwork inside its own box, leaving the selection handles in place. */
export function imageFlipTransform(layer: ImagePrintLayer) {
  const { widthMm, heightMm } = layer.transform;
  if (!layer.mirrored && !layer.flippedVertical) return undefined;
  return `translate(${layer.mirrored ? widthMm : 0}, ${layer.flippedVertical ? heightMm : 0}) scale(${layer.mirrored ? -1 : 1}, ${layer.flippedVertical ? -1 : 1})`;
}

export type TextPrintLayer = PrintLayerBase & {
  type: "text";
  /** Set by the Width field or a side handle. Otherwise the longest line sizes the box. */
  fixedWidth?: boolean;
  backgroundPadding?: number;
  backgroundRadius?: number;
  backgroundRadiusPercent?: number;
  outlineColor?: string;
  outlineWidth?: number;
  text: string;
  fontFamily: string;
  fontSize: number;
  fill: string;
  fontWeight: number;
  align: "left" | "center" | "right";
  lineHeight?: number;
  letterSpacing?: number;
  italic?: boolean;
  uppercase?: boolean;
};

export type ShapeKind = "rect" | "circle" | "line";

export type ShapePrintLayer = PrintLayerBase & {
  type: "shape";
  shapeKind: ShapeKind;
  fill: string;
  stroke: string;
  strokeWidth: number;
};

export type PrintLayer = ImagePrintLayer | TextPrintLayer | ShapePrintLayer;

export type DesignLayersState = {
  layers: PrintLayer[];
  selectedLayerId: string | null;
  patternSide: PrintSide;
  activePieceId: PatternPieceId;
};

export function createLayerId() {
  return `layer-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function defaultTransform(
  widthMm = 120,
  heightMm = 40,
  pieceId: PatternPieceId = "front",
): PrintTransform {
  const piece = ALL_PATTERN_PIECES.find((p) => p.id === pieceId);
  const pw = (piece?.widthCm ?? 53) * 10;
  const ph = (piece?.heightCm ?? 73) * 10;
  return {
    xMm: Math.max(0, (pw - widthMm) / 2),
    yMm: Math.max(0, (ph - heightMm) / 2),
    widthMm,
    heightMm,
    rotationDeg: 0,
    opacity: 1,
  };
}

export function layerKindLabel(layer: PrintLayer): string {
  if (layer.type === "text") return "Text";
  if (layer.type === "image") return "Image";
  const shapeNames: Record<ShapeKind, string> = {
    rect: "Rectangle",
    circle: "Circle",
    line: "Line",
  };
  return `Shape · ${shapeNames[layer.shapeKind]}`;
}

export function layerMeta(layer: PrintLayer): string {
  const piece = ALL_PATTERN_PIECES.find((p) => p.id === layer.pieceId);
  const pieceName = piece?.label.split("·")[0].trim() ?? layer.pieceId;
  return `${pieceName} · ${layer.side}`;
}

export function layerTitle(layer: PrintLayer): string {
  if (layer.type === "text") {
    if (layer.name.trim() && layer.name !== "Text") return layer.name;
    const t = layer.text.trim();
    if (t.length > 0) {
      return t.length > 36 ? `${t.slice(0, 36)}…` : t;
    }
    return "Text layer";
  }
  if (layer.type === "shape") {
    if (layer.name.trim()) return layer.name;
    const shapeNames: Record<ShapeKind, string> = {
      rect: "Rectangle",
      circle: "Circle",
      line: "Line",
    };
    return shapeNames[layer.shapeKind];
  }
  return layer.name?.trim() || "Image";
}

export function sortLayersByZIndex(layers: PrintLayer[]): PrintLayer[] {
  return [...layers].sort((a, b) => a.zIndex - b.zIndex);
}

export function layersForPiece(
  layers: PrintLayer[],
  pieceId: PatternPieceId,
  side: PrintSide,
  includeHidden = false,
): PrintLayer[] {
  return sortLayersByZIndex(
    layers.filter(
      (l) =>
        l.pieceId === pieceId &&
        l.side === side &&
        (includeHidden || l.visible),
    ),
  );
}

export function visibleLayersFor3d(
  layers: PrintLayer[],
  side?: PrintSide,
): PrintLayer[] {
  return sortLayersByZIndex(
    layers.filter(
      (l) => l.visible && (side === undefined || l.side === side),
    ),
  );
}

export function nextZIndex(layers: PrintLayer[]): number {
  if (layers.length === 0) return 0;
  return Math.max(...layers.map((l) => l.zIndex)) + 1;
}

export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml", "image/gif", "image/avif"];
export const IMAGE_LIMIT_MB = 10;
export const IMAGE_START_MM = 180;
export const PRINT_PPI = 300;
export const PNG_PIXELS_PER_MM = PRINT_PPI / 25.4;

export function fitImageToMm(
  naturalW: number,
  naturalH: number,
  maxMm = IMAGE_START_MM,
): { widthMm: number; heightMm: number } {
  if (naturalW <= 0 || naturalH <= 0) {
    return { widthMm: 80, heightMm: 80 };
  }
  const aspect = naturalW / naturalH;
  let widthMm = maxMm;
  let heightMm = maxMm / aspect;
  if (heightMm > maxMm) {
    heightMm = maxMm;
    widthMm = maxMm * aspect;
  }
  return { widthMm, heightMm };
}

export const PATTERN_PIECE_IDS = ALL_PATTERN_PIECES.map(
  (p) => p.id as PatternPieceId,
);

export function isPatternPieceId(id: string): id is PatternPieceId {
  return PATTERN_PIECE_IDS.includes(id as PatternPieceId);
}

// Older documents store the radius in millimetres.
export function textBackgroundRadius(layer: TextPrintLayer): number {
  const half = Math.min(layer.transform.widthMm, layer.transform.heightMm) / 2;
  return layer.backgroundRadiusPercent == null
    ? Math.min(half, layer.backgroundRadius ?? 0)
    : Math.max(0, Math.min(100, layer.backgroundRadiusPercent)) * half / 100;
}
