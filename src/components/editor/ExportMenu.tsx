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
import { cn } from "@/lib/cn";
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
    title: "Catalogue render",
    description:
      "Photo-quality pictures for your website and catalogue",
    icon: Camera,
  },
  {
    id: "pattern-svg",
    title: "Sewing pattern (SVG)",
    description:
      "One vector file with every piece, fabric colours, and prints — for Illustrator, Inkscape, or laser cutting",
    icon: FileCode2,
  },
  {
    id: "print-zip",
    title: "Print files (ZIP)",
    description:
      "Each pattern piece as a layered SVG and a PNG, named as on the pattern, plus each print separately and the spec sheet, for a print shop",
    icon: Printer,
  },
  {
    id: "sublimation-zip",
    title: "Sublimation panels (ZIP)",
    description:
      "Each pattern piece as one full file with bleed, for sublimation and all-over print",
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
}: {
  onExportId?: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen} modal={false}>
      <div className="flex overflow-hidden rounded-md">
        <button
          type="button"
          className="bg-bb-accent px-3 py-2 text-[13px] font-semibold text-white hover:bg-bb-accent-hover"
          onClick={() => setOpen((v) => !v)}
        >
          Export
        </button>
        <PopoverTrigger
          type="button"
          className={cn(
            "flex items-center border-l border-black/20 bg-bb-accent px-2 py-2 text-white",
            "hover:bg-bb-accent-hover data-[popup-open]:bg-bb-accent-hover",
          )}
          aria-label="Export options"
        >
          <ChevronDown className="h-4 w-4" />
        </PopoverTrigger>
      </div>
      <PopoverContent
        align="end"
        side="bottom"
        sideOffset={8}
        className="w-[min(400px,calc(100vw-1rem))] gap-0 rounded-xl border-bb-border bg-bb-panel p-1 shadow-xl ring-bb-border"
      >
        <ul className="flex flex-col">
          {exportOptions.map((option, index) => (
            <li key={option.id}>
              <button
                type="button"
                className={cn(
                  "flex w-full gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-bb-surface-raised",
                  index < exportOptions.length - 1 && "border-b border-bb-border/80",
                )}
                onClick={() => {
                  onExportId?.(option.id);
                  setOpen(false);
                }}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-bb-border bg-bb-surface text-bb-muted">
                  <option.icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                </span>
                <span className="min-w-0 flex-1 py-0.5">
                  <span className="block text-[13px] font-semibold text-bb-text">
                    {option.title}
                  </span>
                  <span className="mt-0.5 block text-[12px] leading-snug text-bb-muted">
                    {option.description}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}