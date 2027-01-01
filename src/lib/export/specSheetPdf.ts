import { gradientForPiece, sortGradientStops, type FabricGradient } from "@/lib/fabricGradient";
import type { PatternUnit } from "@/components/editor/sewing-pattern/patternData";
import { formatDimensions, formatMeasurement } from "./measurementFormat";
import { gradingScale, garmentMeasurement, type GarmentSize } from "./garmentSizing";
import { jsPDF } from "jspdf";
import {
  sortLayersByZIndex,
  layerTitle,
  type PrintLayer,
} from "@/lib/designDocument";
import type { PieceColors } from "@/lib/pieceColors";
import { HOODIE_SCALE_NOTE } from "@/components/editor/sewing-pattern/patternData";
import { patternPieceIds, pieceLabel } from "./patternPieceSvg";

export type SpecSheetInput = {
  unit?: PatternUnit;
  size?: GarmentSize;
  modelName: string;
  material?: string;
  fabricGradient?: FabricGradient;
  modelId?: string;
  patternSide: "outside" | "inside";
  fabricColor: string;
  pieceColors: PieceColors;
  colorMode: "solid" | "gradient";
  layers: PrintLayer[];
};

export function buildSpecSheetPdf(input: SpecSheetInput): Blob {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  let y = 14;

  doc.setFontSize(16);
  doc.text("Forgex — production spec sheet", 14, y);
  y += 10;

  doc.setFontSize(11);
  doc.text(`Model: ${input.modelName}`, 14, y);
  y += 6;
  if (input.size) {
    const { widthCm, lengthCm } = garmentMeasurement(input.modelId, input.size);
    doc.text(`Size: ${input.size} | Flat chest: ${formatMeasurement(widthCm * 10, input.unit)} ${input.unit ?? "cm"} | Body length: ${formatMeasurement(lengthCm * 10, input.unit)} ${input.unit ?? "cm"}`, 14, y);
    y += 6;
  }
  doc.text(`Print side: ${input.patternSide}`, 14, y);
  y += 6;
  if (input.modelId === "hoodie") {
    doc.text(HOODIE_SCALE_NOTE, 14, y);
    y += 6;
  }
  if (input.material) {
    doc.text(`Material: ${input.material}`, 14, y);
    y += 6;
  }
  doc.text(`Color mode: ${input.colorMode}`, 14, y);
  y += 8;

  doc.setFontSize(12);
  doc.text("Fabric colors (per piece)", 14, y);
  y += 6;
  doc.setFontSize(10);
  for (const id of patternPieceIds(input.modelId)) {
    const gradient = input.colorMode === "gradient" && input.fabricGradient
      ? gradientForPiece(input.fabricGradient, id) : null;
    const fill = gradient ? sortGradientStops(gradient.stops).map(stop =>
      `${Math.round(stop.position * 100)}%: ${stop.color} (${Math.round(stop.opacity * 100)}% opacity)`
    ).join(", ") : input.pieceColors[id];
    const lines = doc.splitTextToSize(`${pieceLabel(id)}: ${fill}`, 178);
    if (y + lines.length * 5 > 276) { doc.addPage(); y = 18; }
    doc.text(lines, 18, y);
    y += lines.length * 5;
  }
  y += 4;

  doc.setFontSize(12);
  doc.text("Print layers", 14, y);
  y += 6;
  doc.setFontSize(9);

  const scale = input.size ? gradingScale(input.modelId, input.size) : { x: 1, y: 1 };
  const layers = sortLayersByZIndex(input.layers).filter((l) => l.visible);
  if (layers.length === 0) {
    doc.text("No print layers.", 18, y);
  } else {
    for (const layer of layers) {
      const t = layer.transform;
      const dimensions = formatDimensions(t.widthMm * scale.x, t.heightMm * scale.y, input.unit);
      const position = `(${formatMeasurement(t.xMm * scale.x, input.unit)}, ${formatMeasurement(t.yMm * scale.y, input.unit)}) ${input.unit ?? "cm"}`;
      const line = `${layerTitle(layer)} — ${pieceLabel(layer.pieceId)}, ${layer.side}, ${dimensions} @ ${position}`;
      const wrapped = doc.splitTextToSize(line, 180);
      if (y + wrapped.length * 4 > 285) {
        doc.addPage();
        y = 14;
      }
      doc.text(wrapped, 18, y);
      y += wrapped.length * 4 + 2;
    }
  }

  return doc.output("blob");
}