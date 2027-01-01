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
  TURNTABLE_COUNTDOWN_SECONDS,
  TURNTABLE_RECORD_SECONDS,
  type TurntableExportOverlayState,
} from "@/lib/export/turntableExport";

function delay(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export type DesignExportSnapshot = {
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

function zipToBlob(files: Record<string, Uint8Array>) {
  const zipped = zipSync(files, { level: 6 });
  return new Blob([zipped], { type: "application/zip" });
}

function basePieceOptions(
  snapshot: DesignExportSnapshot,
  bleedMm: number,
): PieceExportOptions {
  return {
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
  for (const pieceId of patternPieceIds(snapshot.modelId)) {
    const label = slugFilename(pieceLabel(pieceId));
    const svg = await embedJerseyFonts(buildPatternPieceSvg(pieceId, opts));
    const { w, h } = pieceSizeMm(pieceId);
    const totalW = w + bleedMm * 2;
    const totalH = h + bleedMm * 2;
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
    const svg = await embedJerseyFonts(standalonePrintLayerSvg(layer));
    files[`prints/${name}-${layer.id.slice(0, 8)}.svg`] = strToU8(svg);
    const { widthMm, heightMm } = layer.transform;
    const png = await svgStringToPngBlob(svg, widthMm + 8, heightMm + 8);
    files[`prints/${name}-${layer.id.slice(0, 8)}.png`] = new Uint8Array(
      await png.arrayBuffer(),
    );
  }
}

async function exportPrintZip(snapshot: DesignExportSnapshot) {
  const files: Record<string, Uint8Array> = {};
  await addPieceFiles(files, snapshot, PRINT_BLEED_MM, "pattern-pieces");
  await addPrintAssets(files, snapshot);
  const spec = buildSpecSheetPdf({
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
  files["spec-sheet.pdf"] = new Uint8Array(await spec.arrayBuffer());
  files["README.txt"] = strToU8(
    "Forgex print package: each pattern piece (SVG+PNG), individual print files, and spec-sheet.pdf.\n" +
    PRINT_RESOLUTION_NOTE +
    (snapshot.modelId === "hoodie" ? HOODIE_SCALE_NOTE : ""),
  );
  downloadBlob("forgex-print-files.zip", zipToBlob(files));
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
    `Sublimation panels include ${SUBLIMATION_BLEED_MM} mm bleed on each piece.\n` +
    PRINT_RESOLUTION_NOTE +
    (snapshot.modelId === "hoodie" ? HOODIE_SCALE_NOTE : ""),
  );
  downloadBlob("forgex-sublimation-panels.zip", zipToBlob(files));
}

async function exportPatternSvg(snapshot: DesignExportSnapshot) {
  const svg = await embedJerseyFonts(buildFullPatternSheetSvg({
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
    "forgex-sewing-pattern.svg",
    new Blob([svg], { type: "image/svg+xml;charset=utf-8" }),
  );
}

async function exportSpecPdf(snapshot: DesignExportSnapshot) {
  const pdf = buildSpecSheetPdf({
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
  downloadBlob("forgex-spec-sheet.pdf", pdf);
}

async function exportCatalogue(snapshot: DesignExportSnapshot) {
  void snapshot;
  const api = getPreviewExport();
  if (!api) {
    throw new Error("Open the 3D preview to export a catalogue render.");
  }
  const blob = await api.capturePng();
  if (!blob) throw new Error("Could not capture 3D render.");
  downloadBlob("forgex-catalogue-render.png", blob);
}

async function exportTurntable(helpers: DesignExportHelpers) {
  const api = getPreviewExport();
  if (!api) {
    throw new Error("Open the 3D preview to export a turntable video.");
  }

  const setOverlay = helpers.setTurntableOverlay;
  const recordSec = TURNTABLE_RECORD_SECONDS;

  try {
    for (let s = TURNTABLE_COUNTDOWN_SECONDS; s >= 1; s--) {
      setOverlay?.({
        phase: "countdown",
        secondsLeft: s,
        recordDurationSec: recordSec,
      });
      await delay(1000);
    }

    setOverlay?.({
      phase: "recording",
      secondsLeft: recordSec,
      recordDurationSec: recordSec,
    });

    const blob = await api.captureTurntableVideo(
      recordSec * 1000,
      (secondsRemaining) => {
        setOverlay?.({
          phase: "recording",
          secondsLeft: secondsRemaining,
          recordDurationSec: recordSec,
        });
      },
    );
    if (!blob) throw new Error("Could not record turntable video.");
    downloadBlob("forgex-turntable.webm", blob);
  } finally {
    setOverlay?.(null);
  }
}

export async function runDesignExport(
  exportId: string,
  snapshot: DesignExportSnapshot,
  helpers: DesignExportHelpers,
) {
  switch (exportId) {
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
    case "turntable":
      return exportTurntable(helpers);
    default:
      throw new Error(`Unknown export: ${exportId}`);
  }
}