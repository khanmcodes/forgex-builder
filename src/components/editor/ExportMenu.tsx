"use client";

import { cutHeightCm, piecesForModel, type PatternUnit } from "./sewing-pattern/patternData";
import { formatDimensions, formatMeasurement } from "@/lib/export/measurementFormat";
import { usePatternUnit } from "./editorPreferences";
import { gradedPiecePath } from "@/lib/export/gradedPatternPath";
import { garmentSizes, garmentMeasurement, gradingScale, type GarmentSize } from "@/lib/export/garmentSizing";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { supportsVideoFormat, videoFormats, TURNTABLE_RECORD_SECONDS } from "@/lib/export/turntableExport";

import { useState, type ElementType } from "react";
import {
  Camera,
  ChevronDown,
  FileCode2,
  FileText,
  Printer,
  Shirt,
  Video,
} from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

type ExportOption = {
  id: string;
  title: string;
  description: string;
  icon: ElementType;
};

const exportOptions: ExportOption[] = [
  {
    id: "catalogue",
    title: "3D render image",
    description: "High-resolution PNG of the current 3D view",
    icon: Camera,
  },
  {
    id: "pattern-svg",
    title: "Sewing pattern (SVG)",
    description: "Vector pattern with colors and artwork",
    icon: FileCode2,
  },
  {
    id: "print-zip",
    title: "Print files (ZIP)",
    description: "Print-ready SVG and PNG files with spec sheet",
    icon: Printer,
  },
  {
    id: "sublimation-zip",
    title: "Sublimation panels (ZIP)",
    description: "Heat-print panels with extra edge coverage",
    icon: Shirt,
  },
  {
    id: "spec-pdf",
    title: "Spec sheet (PDF)",
    description: "Artwork sizes and placement for production",
    icon: FileText,
  },
  {
    id: "turntable",
    title: "Turntable video",
    description: "Automatic 360° rotation of the garment",
    icon: Video,
  },
];

function SizeMeasurements({ modelId, size, unit }: { modelId?: string; size: GarmentSize; unit: PatternUnit }) {
  const scale = gradingScale(modelId, size);
  return (
    <details className="text-xs text-bb-muted">
      <summary className="cursor-pointer font-medium text-bb-text">Pattern piece dimensions</summary>
      <dl className="mt-2 max-h-36 space-y-1 overflow-y-auto">
        {piecesForModel(modelId).map(piece => (
          <div key={piece.id} className="flex justify-between gap-3">
            <dt>{piece.label}</dt>
            <dd className="tabular-nums">{formatDimensions(piece.widthCm * 10 * scale.x, cutHeightCm(piece) * 10 * scale.y, unit)}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

function SizeOutline({ modelId, size }: { modelId?: string; size: GarmentSize }) {
  const front = piecesForModel(modelId).find(piece => piece.id === "front" || piece.id === "hoodie-front");
  if (!front) return null;
  const { widthCm, lengthCm } = garmentMeasurement(modelId, size);
  const width = widthCm * 10;
  const height = lengthCm * 10;
  const scale = gradingScale(modelId, size);
  // All thumbnails use the same millimetre scale so sizes are comparable.
  return (
    <svg aria-hidden="true" viewBox="0 0 740 840" className="mx-auto h-full w-full">
      <path transform={`translate(${(740 - width) / 2} ${820 - height})`} d={gradedPiecePath(front, scale)}
        fill="currentColor" fillOpacity=".15" stroke="currentColor" strokeWidth="9" strokeLinejoin="round" />
    </svg>
  );
}

export function ExportMenu({
  onExportId,
  busy = false,
  visualExportReason,
  modelId,
}: {
  onExportId?: (id: string) => void;
  busy?: boolean;
  visualExportReason?: string;
  modelId?: string;
}) {
  const [unit] = usePatternUnit();
  const [open, setOpen] = useState(false);
  const [pendingExport, setPendingExport] = useState<string | null>(null);
  const [size, setSize] = useState<GarmentSize>("M");

  function selectExport(id: string) {
    setOpen(false);
    if (["pattern-svg", "print-zip", "sublimation-zip", "spec-pdf"].includes(id)) {
      setPendingExport(id);
    } else {
      onExportId?.(id);
    }
  }
  const videoSupported = open && supportsVideoFormat(videoFormats[0].mime);

  return (
    <>
    <Popover open={open} onOpenChange={setOpen} modal={false}>
      <div className="bb-export flex rounded-lg">
        <button
          type="button"
          aria-expanded={open} aria-haspopup="dialog"
          className="bb-button bb-primary rounded-r-none focus-visible:z-10 px-3 py-2 text-[13px]"
          onClick={() => setOpen((v) => !v)}
        >
          {busy ? "Exporting…" : "Export"}
        </button>
        <PopoverTrigger
          type="button"
          className="bb-button bb-primary flex items-center rounded-l-none focus-visible:z-10 border-l border-black/20 px-2 py-2"
          aria-label="Export options"
        >
          <ChevronDown className="h-4 w-4" />
        </PopoverTrigger>
      </div>
      <PopoverContent
        align="end"
        side="bottom"
        sideOffset={8}
        className="w-[min(400px,calc(100vw-1rem))] max-h-[min(var(--available-height),calc(100dvh-4rem))] gap-0 overflow-y-auto overscroll-contain rounded-xl border-bb-border bg-bb-panel p-1 shadow-xl ring-bb-border"
      >
        {["Production", "Visuals"].map(group => (
          <div key={group}>
            <h3 className="px-3 pb-1 pt-3 text-xs font-semibold text-bb-muted">{group}</h3>
            {group === "Visuals" && visualExportReason && <p className="px-3 pb-2 text-xs text-bb-muted">{visualExportReason}</p>}
            <ul>
              {exportOptions.filter(option => (option.id === "catalogue" || option.id === "turntable") === (group === "Visuals")).map(option => (
                <li key={option.id}>
                  <button type="button" disabled={busy || (group === "Visuals" && !!visualExportReason) || (option.id === "turntable" && !videoSupported)}
                    className="bb-button flex w-full items-center gap-3 px-2 py-2 text-left disabled:opacity-40"
                    onClick={() => selectExport(option.id === "turntable" ? "turntable-mp4" : option.id)}>
                    <option.icon size={18} className="shrink-0 text-bb-muted" />
                    <span className="min-w-0">
                      <span className="block text-[13px] font-semibold text-bb-text">{option.title}</span>
                      <span className="block text-xs text-bb-muted">{option.id === "turntable"
                        ? videoSupported ? `MP4 · 360° rotation · ~${(TURNTABLE_RECORD_SECONDS * videoFormats[0].bitrate / 8_000_000).toFixed(1)} MB` : "MP4 recording unavailable in this browser"
                        : option.description}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </PopoverContent>
    </Popover>
    <Dialog open={!!pendingExport} onOpenChange={value => { if (!value) setPendingExport(null); }}>
      <DialogContent className="bg-bb-panel text-bb-text ring-bb-border">
        <DialogTitle>Select garment size</DialogTitle>
        <DialogDescription className="text-bb-muted">Choose a size for your production files.</DialogDescription>
        <div role="group" aria-label="Garment size" className="flex gap-1 rounded-lg border border-bb-border bg-bb-surface p-1">
          {garmentSizes.map(option => (
            <button key={option} type="button" aria-pressed={size === option} onClick={() => setSize(option)}
              className="bb-button bb-segment bb-quiet min-w-0 flex-1 px-1 py-2 text-xs font-semibold">
              {option}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-4 rounded-lg bg-bb-surface p-3">
          <div className="h-28 w-24 shrink-0 text-bb-muted"><SizeOutline modelId={modelId} size={size} /></div>
          <div className="space-y-2">
            <p className="text-sm font-semibold text-bb-text">Size {size}</p>
            <div className="text-xs text-bb-muted">
              <p>Chest width <span className="font-medium text-bb-text">{formatMeasurement(garmentMeasurement(modelId, size).widthCm * 10, unit)} {unit}</span></p>
              <p>Body length <span className="font-medium text-bb-text">{formatMeasurement(garmentMeasurement(modelId, size).lengthCm * 10, unit)} {unit}</span></p>
            </div>
          </div>
        </div>
        <SizeMeasurements modelId={modelId} size={size} unit={unit} />
        <details className="text-xs text-bb-muted">
          <summary className="cursor-pointer">Sizing reference</summary>
          <p className="mt-1">
            <a className="underline" href={modelId === "hoodie"
              ? "https://www.sharpbydesign.com.au/pages/hoods-sweats-sizing-guide"
              : "https://www.noiseorigin.com/size-guideline/"} target="_blank" rel="noreferrer">
              {modelId === "hoodie" ? "Sharp by Design" : "Noise Origin"} chart
            </a>. XXS is extrapolated. Confirm seams before cutting.
          </p>
        </details>
        <button type="button" className="bb-button bb-primary px-4 py-2" onClick={() => {
          if (pendingExport) onExportId?.(`${pendingExport}:${size}`);
          setPendingExport(null);
        }}>Export {size}</button>
      </DialogContent>
    </Dialog>
    </>
  );
}