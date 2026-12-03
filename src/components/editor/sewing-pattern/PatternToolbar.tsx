"use client";

import type { ElementType } from "react";
import {
  Hand,
  ImageIcon,
  MousePointer2,
  Shapes,
  Type,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { usePatternViewport, type PatternTool } from "./PatternViewportContext";

const tools: { id: PatternTool; icon: ElementType; label: string }[] = [
  { id: "select", icon: MousePointer2, label: "Select" },
  { id: "hand", icon: Hand, label: "Pan" },
  { id: "image", icon: ImageIcon, label: "Image" },
  { id: "text", icon: Type, label: "Text" },
  { id: "shapes", icon: Shapes, label: "Shapes" },
];

const units = ["mm", "cm", "in"] as const;

export function PatternToolbar() {
  const { activeTool, setActiveTool, unit, setUnit } = usePatternViewport();

  return (
    <>
      <div className="absolute left-9 top-9 z-20 flex flex-col gap-1 rounded-xl border border-bb-border bg-bb-surface/95 p-1 shadow-lg backdrop-blur-sm">
        {tools.map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            type="button"
            aria-label={label}
            onClick={() => setActiveTool(id)}
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-lg transition-colors",
              activeTool === id
                ? "bg-bb-accent text-white"
                : "text-bb-muted hover:bg-bb-surface-raised hover:text-bb-text",
            )}
          >
            <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </button>
        ))}
      </div>
      <div className="absolute bottom-4 left-3 z-20 flex items-center gap-0.5 rounded-xl border border-bb-border bg-bb-surface/95 p-1 shadow-lg backdrop-blur-sm">
        {units.map((u) => (
          <button
            key={u}
            type="button"
            onClick={() => setUnit(u)}
            className={cn(
              "rounded-lg px-2.5 py-1 text-[12px] font-semibold uppercase tracking-wide",
              unit === u
                ? "bg-bb-accent text-white"
                : "text-bb-muted hover:text-bb-text",
            )}
          >
            {u}
          </button>
        ))}
      </div>
    </>
  );
}