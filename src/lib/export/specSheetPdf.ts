import { jsPDF } from "jspdf";
import {
  sortLayersByZIndex,
  layerTitle,
  type PrintLayer,
} from "@/lib/designDocument";
import type { PieceColors } from "@/lib/pieceColors";
import { PIECE_COLOR_IDS } from "@/lib/pieceColors";
import { pieceLabel } from "@/lib/export/patternPieceSvg";

export type SpecSheetInput = {
  modelName: string;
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
  doc.text(`Colour mode: ${input.colorMode}`, 14, y);
  y += 8;

  doc.setFontSize(12);
  doc.text("Fabric colours (per piece)", 14, y);
  y += 6;
  doc.setFontSize(10);
  for (const id of PIECE_COLOR_IDS) {
    doc.text(`${pieceLabel(id)}: ${input.pieceColors[id]}`, 18, y);
    y += 5;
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
      const line = `${layerTitle(layer)} — ${layer.pieceId}, ${layer.side}, ${Math.round(layer.transform.widthMm)}×${Math.round(layer.transform.heightMm)} mm @ (${Math.round(layer.transform.xMm)}, ${Math.round(layer.transform.yMm)})`;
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