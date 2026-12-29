"use client";

import type { ElementType } from "react";
import { ImageIcon, MousePointer2, Type } from "lucide-react";
import { usePatternViewport, type PatternTool } from "./PatternViewportContext";

const tools: { id: PatternTool; icon: ElementType; label: string }[] = [
  { id: "select", icon: MousePointer2, label: "Select" },
  { id: "image", icon: ImageIcon, label: "Image" },
  { id: "text", icon: Type, label: "Text" },
];

const units = ["mm", "cm", "in"] as const;

export function PatternToolbar() {
  const { activeTool, setActiveTool, unit, setUnit } = usePatternViewport();

  return (
    <>
      <div className="bb-pattern-tools absolute left-9 top-9 z-20 flex flex-col gap-1 rounded-xl border border-bb-border bg-bb-panel/95 p-1 shadow-sm backdrop-blur-md">
        {tools.map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            type="button"
            aria-label={label}
            onClick={() => setActiveTool(id)}
            aria-pressed={activeTool === id}
            className="bb-button bb-quiet grid size-10 place-items-center"
          >
            <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </button>
        ))}
      </div>
      <div className="bb-pattern-units absolute bottom-4 left-3 z-20 flex items-center gap-0.5 rounded-xl border border-bb-border bg-bb-panel/95 p-1 shadow-sm backdrop-blur-md">
        {units.map((u) => (
          <button
            key={u}
            type="button"
            onClick={() => setUnit(u)}
            aria-pressed={unit === u}
            className="bb-button bb-quiet px-2.5 py-1 text-xs uppercase tracking-wide"
          >
            {u}
          </button>
        ))}
      </div>
    </>
  );
}
