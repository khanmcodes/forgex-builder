"use client";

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

export function ExportMenu({
  onExportId,
  busy = false,
  visualExportReason,
}: {
  onExportId?: (id: string) => void;
  busy?: boolean;
  visualExportReason?: string;
}) {
  const [open, setOpen] = useState(false);
  const videoSupported = open && supportsVideoFormat(videoFormats[0].mime);

  return (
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
                    onClick={() => { onExportId?.(option.id === "turntable" ? "turntable-mp4" : option.id); setOpen(false); }}>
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
  );
}