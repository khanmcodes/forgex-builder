"use client";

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
    title: "Catalog render",
    description:
      "A PNG of the garment from the current camera angle",
    icon: Camera,
  },
  {
    id: "pattern-svg",
    title: "Sewing pattern (SVG)",
    description:
      "One vector file with every piece, fabric colors, and prints — for Illustrator, Inkscape, or laser cutting",
    icon: FileCode2,
  },
  {
    id: "print-zip",
    title: "Print files (ZIP)",
    description:
      "Each pattern piece as a grouped SVG and a PNG, named as on the pattern, plus each print separately and the spec sheet, for a print shop",
    icon: Printer,
  },
  {
    id: "sublimation-zip",
    title: "Sublimation panels (ZIP)",
    description:
      "SVG and PNG panels with extra fabric around the edges for all-over heat printing",
    icon: Shirt,
  },
  {
    id: "spec-pdf",
    title: "Spec sheet (PDF)",
    description: "Print sizes and positions, for sewing and production",
    icon: FileText,
  },
  {
    id: "turntable",
    title: "Turntable video",
    description: "A short 360° video of the garment, for Reels and stories",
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
  const videoUnavailable = open && !visualExportReason && (
    typeof MediaRecorder === "undefined" ||
    !HTMLCanvasElement.prototype.captureStream ||
    !MediaRecorder.isTypeSupported("video/webm")
  );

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
                  <button type="button" disabled={busy || (group === "Visuals" && !!visualExportReason) || (option.id === "turntable" && videoUnavailable)}
                    className="bb-button flex w-full gap-3 px-2 py-2.5 text-left disabled:opacity-40"
                    onClick={() => { onExportId?.(option.id); setOpen(false); }}>
                    <option.icon size={18} className="mt-1 shrink-0 text-bb-muted" />
                    <span className="min-w-0">
                      <span className="block text-[13px] font-semibold text-bb-text">{option.title}</span>
                      <span className="mt-0.5 block text-xs leading-snug text-bb-muted">{option.id === "turntable" && videoUnavailable ? "This browser cannot record WebM video." : option.description}</span>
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