import { gradientForPiece, sortGradientStops, type FabricGradient } from "@/lib/fabricGradient";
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

  const layers = sortLayersByZIndex(input.layers).filter((l) => l.visible);
  if (layers.length === 0) {
    doc.text("No print layers.", 18, y);
  } else {
    for (const layer of layers) {
      const line = `${layerTitle(layer)} — ${pieceLabel(layer.pieceId)}, ${layer.side}, ${Math.round(layer.transform.widthMm)}×${Math.round(layer.transform.heightMm)} mm @ (${Math.round(layer.transform.xMm)}, ${Math.round(layer.transform.yMm)})`;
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