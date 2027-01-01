import { formatMeasurement, svgLength } from "./measurementFormat";
import type { PatternUnit } from "@/components/editor/sewing-pattern/patternData";
import { gradingScale, isGarmentSize, type GarmentSize } from "./garmentSizing";
import { embedJerseyFonts } from "@/lib/jerseyFonts";
import { zipSync, strToU8 } from "fflate";
import type { PrintLayer } from "@/lib/designDocument";
import type { FabricGradient } from "@/lib/fabricGradient";
import type { PieceColors } from "@/lib/pieceColors";
import { sortLayersByZIndex, layerTitle } from "@/lib/designDocument";
import { downloadBlob, slugFilename } from "@/lib/export/download";
import {
  buildFullPatternSheetSvg,
  buildPatternPieceSvg,
  patternPieceIds,
  pieceLabel,
  pieceSizeMm,
  type PieceExportOptions,
} from "@/lib/export/patternPieceSvg";
import { standalonePrintLayerSvg } from "@/lib/export/printLayerMarkup";
import { svgStringToPngBlob } from "@/lib/export/svgRasterize";
import { buildSpecSheetPdf } from "@/lib/export/specSheetPdf";
import { HOODIE_SCALE_NOTE } from "@/components/editor/sewing-pattern/patternData";
import { getPreviewExport } from "@/lib/previewExportBridge";
import {
  videoFormats,
  TURNTABLE_RECORD_SECONDS,
  type TurntableExportOverlayState,
} from "@/lib/export/turntableExport";



export type DesignExportSnapshot = {
  unit?: PatternUnit;
  size?: GarmentSize;
  modelName: string;
  material?: string;
  layers: PrintLayer[];
  modelId?: string;
  patternSide: "outside" | "inside";
  fabricColor: string;
  pieceColors: PieceColors;
  colorMode: "solid" | "gradient";
  fabricGradient: FabricGradient;
};

export type DesignExportHelpers = {
  setView360: (enabled: boolean) => void;
  setTurntableOverlay?: (state: TurntableExportOverlayState | null) => void;
};

const PRINT_BLEED_MM = 0;
const SUBLIMATION_BLEED_MM = 8;

const PRINT_RESOLUTION_NOTE = "PNG files are rendered at 300 PPI, or 150 PPI if a panel exceeds the browser’s canvas limit. Each file includes its print density.\n";

function productionName(snapshot: DesignExportSnapshot) {
  return ["forgex", slugFilename(snapshot.modelName) || "garment", snapshot.size].filter(Boolean).join("-");
}

function zipToBlob(files: Record<string, Uint8Array>) {
  const zipped = zipSync(files, { level: 6 });
  return new Blob([zipped], { type: "application/zip" });
}

function basePieceOptions(
  snapshot: DesignExportSnapshot,
  bleedMm: number,
): PieceExportOptions {
  return {
    unit: snapshot.unit,
    size: snapshot.size,
    bleedMm,
    includeAnnotations: true,
    fabricColor: snapshot.fabricColor,
    pieceColors: snapshot.pieceColors,
    colorMode: snapshot.colorMode,
    fabricGradient: snapshot.fabricGradient,
    layers: snapshot.layers,
    modelId: snapshot.modelId,
    patternSide: snapshot.patternSide,
  };
}

async function addPieceFiles(
  files: Record<string, Uint8Array>,
  snapshot: DesignExportSnapshot,
  bleedMm: number,
  folder: string,
) {
  const opts = basePieceOptions(snapshot, bleedMm);
  const prefix = productionName(snapshot);
  for (const pieceId of patternPieceIds(snapshot.modelId)) {
    const label = `${prefix}-${slugFilename(pieceLabel(pieceId))}`;
    const svg = await embedJerseyFonts(buildPatternPieceSvg(pieceId, opts));
    const { w, h } = pieceSizeMm(pieceId);
    const scale = snapshot.size ? gradingScale(snapshot.modelId, snapshot.size) : { x: 1, y: 1 };
    const totalW = w * scale.x + bleedMm * 2;
    const totalH = h * scale.y + bleedMm * 2;
    const png = await svgStringToPngBlob(svg, totalW, totalH);
    const pngBuf = new Uint8Array(await png.arrayBuffer());
    files[`${folder}/${label}/${label}.svg`] = strToU8(svg);
    files[`${folder}/${label}/${label}.png`] = pngBuf;
  }
}

async function addPrintAssets(
  files: Record<string, Uint8Array>,
  snapshot: DesignExportSnapshot,
) {
  const prints = sortLayersByZIndex(snapshot.layers).filter((l) => l.visible);
  for (const layer of prints) {
    const name = slugFilename(layerTitle(layer) || layer.id);
    const { widthMm, heightMm } = layer.transform;
    const scale = snapshot.size ? gradingScale(snapshot.modelId, snapshot.size) : { x: 1, y: 1 };
    const width = (widthMm + 8) * scale.x;
    const height = (heightMm + 8) * scale.y;
    const original = standalonePrintLayerSvg(layer)
      .replace(`width="${widthMm + 8}mm"`, `width="${svgLength(width, snapshot.unit)}"`)
      .replace(`height="${heightMm + 8}mm"`, `height="${svgLength(height, snapshot.unit)}"`)
      .replace('viewBox=', 'preserveAspectRatio="none" viewBox=');
    const svg = await embedJerseyFonts(original);
    files[`prints/${productionName(snapshot)}-${name}-${layer.id.slice(0, 8)}.svg`] = strToU8(svg);
    const png = await svgStringToPngBlob(svg, width, height);
    files[`prints/${productionName(snapshot)}-${name}-${layer.id.slice(0, 8)}.png`] = new Uint8Array(
      await png.arrayBuffer(),
    );
  }
}

async function exportPrintZip(snapshot: DesignExportSnapshot) {
  const files: Record<string, Uint8Array> = {};
  await addPieceFiles(files, snapshot, PRINT_BLEED_MM, "pattern-pieces");
  await addPrintAssets(files, snapshot);
  const spec = buildSpecSheetPdf({
    unit: snapshot.unit,
    size: snapshot.size,
    modelName: snapshot.modelName,
    material: snapshot.material,
    fabricGradient: snapshot.fabricGradient,
    modelId: snapshot.modelId,
    patternSide: snapshot.patternSide,
    fabricColor: snapshot.fabricColor,
    pieceColors: snapshot.pieceColors,
    colorMode: snapshot.colorMode,
    layers: snapshot.layers,
  });
  files[`${productionName(snapshot)}-spec-sheet.pdf`] = new Uint8Array(await spec.arrayBuffer());
  files["README.txt"] = strToU8(
    "Forgex print package: each pattern piece (SVG+PNG), individual print files, and spec-sheet.pdf.\n" +
    PRINT_RESOLUTION_NOTE +
    (snapshot.modelId === "hoodie" ? HOODIE_SCALE_NOTE : ""),
  );
  downloadBlob(`${productionName(snapshot)}-print-files.zip`, zipToBlob(files));
}

async function exportSublimationZip(snapshot: DesignExportSnapshot) {
  const files: Record<string, Uint8Array> = {};
  await addPieceFiles(
    files,
    snapshot,
    SUBLIMATION_BLEED_MM,
    "sublimation-panels",
  );
  files["README.txt"] = strToU8(
    `Sublimation panels include ${formatMeasurement(SUBLIMATION_BLEED_MM, snapshot.unit)} ${snapshot.unit ?? "cm"} bleed on each piece.\n` +
    PRINT_RESOLUTION_NOTE +
    (snapshot.modelId === "hoodie" ? HOODIE_SCALE_NOTE : ""),
  );
  downloadBlob(`${productionName(snapshot)}-sublimation-panels.zip`, zipToBlob(files));
}

async function exportPatternSvg(snapshot: DesignExportSnapshot) {
  const svg = await embedJerseyFonts(buildFullPatternSheetSvg({
    unit: snapshot.unit,
    size: snapshot.size,
    includeAnnotations: true,
    fabricColor: snapshot.fabricColor,
    pieceColors: snapshot.pieceColors,
    colorMode: snapshot.colorMode,
    fabricGradient: snapshot.fabricGradient,
    layers: snapshot.layers,
    modelId: snapshot.modelId,
    patternSide: snapshot.patternSide,
  }));
  downloadBlob(
    `${productionName(snapshot)}-sewing-pattern.svg`,
    new Blob([svg], { type: "image/svg+xml;charset=utf-8" }),
  );
}

async function exportSpecPdf(snapshot: DesignExportSnapshot) {
  const pdf = buildSpecSheetPdf({
    unit: snapshot.unit,
    size: snapshot.size,
    modelName: snapshot.modelName,
    material: snapshot.material,
    fabricGradient: snapshot.fabricGradient,
    modelId: snapshot.modelId,
    patternSide: snapshot.patternSide,
    fabricColor: snapshot.fabricColor,
    pieceColors: snapshot.pieceColors,
    colorMode: snapshot.colorMode,
    layers: snapshot.layers,
  });
  downloadBlob(`${productionName(snapshot)}-spec-sheet.pdf`, pdf);
}

async function exportCatalogue(snapshot: DesignExportSnapshot) {
  void snapshot;
  const api = getPreviewExport();
  if (!api) {
    throw new Error("Open the 3D preview to export a 3D render image.");
  }
  const blob = await api.capturePng();
  if (!blob) throw new Error("Could not capture 3D render.");
  downloadBlob("forgex-3d-render.png", blob);
}

async function exportTurntable(helpers: DesignExportHelpers, formatId: string) {
  const api = getPreviewExport();
  const format = videoFormats.find(item => item.id === formatId);
  if (!api || !format) throw new Error("Open the 3D preview to export a video.");
  const seconds = TURNTABLE_RECORD_SECONDS;
  try {
    helpers.setTurntableOverlay?.({ phase: "recording", secondsLeft: seconds, recordDurationSec: seconds });
    const blob = await api.captureTurntableVideo(seconds * 1000, format.mime, secondsLeft => {
      helpers.setTurntableOverlay?.({ phase: "recording", secondsLeft, recordDurationSec: seconds });
    });
    if (!blob) throw new Error("This video format is unavailable in your browser.");
    downloadBlob(`forgex-turntable.${format.id}`, blob);
  } finally {
    helpers.setTurntableOverlay?.(null);
  }
}

export async function runDesignExport(
  exportId: string,
  snapshot: DesignExportSnapshot,
  helpers: DesignExportHelpers,
) {
  const [optionId, size] = exportId.split(":");
  if (size && isGarmentSize(size)) snapshot = { ...snapshot, size };
  switch (optionId) {
    case "catalogue":
      return exportCatalogue(snapshot);
    case "print-zip":
      return exportPrintZip(snapshot);
    case "sublimation-zip":
      return exportSublimationZip(snapshot);
    case "pattern-svg":
      return exportPatternSvg(snapshot);
    case "spec-pdf":
      return exportSpecPdf(snapshot);
    case "turntable-mp4":
      return exportTurntable(helpers, exportId.slice("turntable-".length));
    default:
      throw new Error(`Unknown export: ${exportId}`);
  }
}