"use client";

import { useState, type ElementType } from "react";
import {
  Circle,
  Hand,
  ImageIcon,
  Minus,
  MousePointer2,
  Shapes,
  Square,
  Type,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { usePatternViewport, type PatternTool } from "./PatternViewportContext";
import type { ShapeKind } from "@/lib/designDocument";

const tools: { id: PatternTool; icon: ElementType; label: string }[] = [
  { id: "select", icon: MousePointer2, label: "Select" },
  { id: "hand", icon: Hand, label: "Pan" },
  { id: "image", icon: ImageIcon, label: "Image" },
  { id: "text", icon: Type, label: "Text" },
  { id: "shapes", icon: Shapes, label: "Shapes" },
];

const shapeOptions: { id: ShapeKind; icon: ElementType; label: string }[] = [
  { id: "rect", icon: Square, label: "Rectangle" },
  { id: "circle", icon: Circle, label: "Circle" },
  { id: "line", icon: Minus, label: "Line" },
];

const units = ["mm", "cm", "in"] as const;

export function PatternToolbar() {
  const { activeTool, setActiveTool, unit, setUnit, shapeKind, setShapeKind } =
    usePatternViewport();
  const [shapesOpen, setShapesOpen] = useState(false);

  return (
    <>
      <div className="absolute left-9 top-9 z-20 flex flex-col gap-1 rounded-xl border border-bb-border bg-white p-1 shadow-lg dark:bg-bb-surface/95 dark:backdrop-blur-sm">
        {tools.map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            type="button"
            aria-label={label}
            onClick={() => {
              setActiveTool(id);
              if (id === "shapes") setShapesOpen(true);
              else setShapesOpen(false);
            }}
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-lg transition-colors",
              activeTool === id
                ? "bg-bb-accent text-white"
                : "text-bb-muted hover:bg-black/5 hover:text-bb-text dark:hover:bg-bb-surface-raised",
            )}
          >
            <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </button>
        ))}
        {shapesOpen && activeTool === "shapes" && (
          <div className="mt-1 flex flex-col gap-0.5 border-t border-bb-border pt-1">
            {shapeOptions.map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                type="button"
                aria-label={label}
                onClick={() => setShapeKind(id)}
                className={cn(
                  "flex h-9 w-10 items-center justify-center rounded-lg",
                  shapeKind === id
                    ? "bg-bb-accent text-white"
                    : "text-bb-muted hover:bg-black/5 dark:hover:bg-bb-surface-raised",
                )}
              >
                <Icon className="h-4 w-4" strokeWidth={1.75} />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="absolute bottom-4 left-3 z-20 flex items-center gap-0.5 rounded-xl border border-bb-border bg-white p-1 shadow-lg dark:bg-bb-surface/95 dark:backdrop-blur-sm">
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