import { PATTERN_PIECES } from "@/components/editor/sewing-pattern/patternData";

export type PrintSide = "outside" | "inside";

export type PatternPieceId =
  | "front"
  | "back"
  | "sleeve-left"
  | "sleeve-right"
  | "neck-front"
  | "neck-back";

export type PrintTransform = {
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  rotationDeg: number;
  opacity: number;
};

export type PrintLayerBase = {
  id: string;
  name: string;
  side: PrintSide;
  pieceId: PatternPieceId;
  visible: boolean;
  zIndex: number;
  transform: PrintTransform;
};

export type ImagePrintLayer = PrintLayerBase & {
  type: "image";
  src: string;
  naturalSize: { w: number; h: number };
};

export type TextPrintLayer = PrintLayerBase & {
  type: "text";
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
  /** Horizontal mirror on the print (L↔R). */
  mirrored?: boolean;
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
  const piece = PATTERN_PIECES.find((p) => p.id === pieceId);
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
  const piece = PATTERN_PIECES.find((p) => p.id === layer.pieceId);
  const pieceName = piece?.label.split("·")[0].trim() ?? layer.pieceId;
  return `${pieceName} · ${layer.side}`;
}

export function layerTitle(layer: PrintLayer): string {
  if (layer.type === "text") {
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

export function fitImageToMm(
  naturalW: number,
  naturalH: number,
  maxMm = 180,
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

export const PATTERN_PIECE_IDS = PATTERN_PIECES.map(
  (p) => p.id as PatternPieceId,
);

export function isPatternPieceId(id: string): id is PatternPieceId {
  return PATTERN_PIECE_IDS.includes(id as PatternPieceId);
}