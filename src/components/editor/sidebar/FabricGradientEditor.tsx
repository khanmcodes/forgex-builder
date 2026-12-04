"use client";

import { useCallback, useEffect, useRef } from "react";
import { ArrowLeftRight, Pipette, Trash2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { normalizeHex, pickScreenColor } from "@/lib/color";
import {
  MAX_FABRIC_GRADIENT_STOPS,
  createFabricGradientId,
  fabricGradientCss,
  sortGradientStops,
  swapGradientEnds,
  type FabricGradient,
  type FabricGradientStop,
} from "@/lib/fabricGradient";
import { ColorWheelTrigger } from "./ui/ColorPickerPopover";

type FabricGradientEditorProps = {
  gradient: FabricGradient;
  onChange: (gradient: FabricGradient) => void;
  selectedStopId: string;
  onSelectedStopIdChange: (id: string) => void;
};

type DragState = {
  id: string;
  pointerId: number;
  startX: number;
  startY: number;
  removeArmed: boolean;
};

export function FabricGradientEditor({
  gradient,
  onChange,
  selectedStopId,
  onSelectedStopIdChange,
}: FabricGradientEditorProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);

  const sorted = sortGradientStops(gradient.stops);
  const selected =
    sorted.find((s) => s.id === selectedStopId) ?? sorted[0] ?? null;

  const patchStops = useCallback(
    (stops: FabricGradientStop[]) => {
      onChange({ stops: sortGradientStops(stops) });
    },
    [onChange],
  );

  const updateStop = useCallback(
    (id: string, patch: Partial<FabricGradientStop>) => {
      patchStops(
        gradient.stops.map((stop) =>
          stop.id === id ? { ...stop, ...patch } : stop,
        ),
      );
    },
    [gradient.stops, patchStops],
  );

  const positionFromClientX = useCallback((clientX: number) => {
    const track = trackRef.current;
    if (!track) return 0;
    const rect = track.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  }, []);

  const addStopAt = useCallback(
    (position: number) => {
      if (gradient.stops.length >= MAX_FABRIC_GRADIENT_STOPS) return;
      const sortedStops = sortGradientStops(gradient.stops);
      let color = "#FFFFFF";
      for (let i = 0; i < sortedStops.length - 1; i++) {
        const a = sortedStops[i];
        const b = sortedStops[i + 1];
        if (position >= a.position && position <= b.position) {
          color = a.color;
          break;
        }
      }
      const id = createFabricGradientId();
      patchStops([
        ...gradient.stops,
        { id, color: normalizeHex(color), position, opacity: 1 },
      ]);
      onSelectedStopIdChange(id);
    },
    [gradient.stops, onSelectedStopIdChange, patchStops],
  );

  const removeStop = useCallback(
    (id: string) => {
      if (gradient.stops.length <= 2) return;
      const next = gradient.stops.filter((s) => s.id !== id);
      patchStops(next);
      if (selectedStopId === id) {
        onSelectedStopIdChange(sortGradientStops(next)[0]?.id ?? "");
      }
    },
    [gradient.stops, onSelectedStopIdChange, patchStops, selectedStopId],
  );

  const beginStopDrag = useCallback(
    (stop: FabricGradientStop, clientX: number, clientY: number, pointerId: number) => {
      onSelectedStopIdChange(stop.id);
      dragRef.current = {
        id: stop.id,
        pointerId,
        startX: clientX,
        startY: clientY,
        removeArmed: false,
      };
    },
    [onSelectedStopIdChange],
  );

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;

      const dy = e.clientY - drag.startY;
      if (gradient.stops.length > 2 && dy > 32 && !drag.removeArmed) {
        drag.removeArmed = true;
        removeStop(drag.id);
        dragRef.current = null;
        return;
      }

      if (!drag.removeArmed) {
        updateStop(drag.id, { position: positionFromClientX(e.clientX) });
      }
    };

    const endDrag = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;
      dragRef.current = null;
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", endDrag);
      window.removeEventListener("pointercancel", endDrag);
    };
  }, [gradient.stops.length, positionFromClientX, removeStop, updateStop]);

  const onTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    addStopAt(positionFromClientX(e.clientX));
  };

  const endLabel = (stop: FabricGradientStop, index: number) => {
    if (index === 0 && stop.position <= 0.08) return "Top";
    if (index === sorted.length - 1 && stop.position >= 0.92) return "Bottom";
    return null;
  };

  return (
    <div className="mt-2 space-y-3 rounded-lg border border-bb-border bg-bb-surface/40 p-3">
      <div ref={trackRef} className="relative h-[4.75rem] select-none">
        <div
          role="presentation"
          onPointerDown={onTrackPointerDown}
          className="absolute bottom-6 left-0 right-0 h-9 cursor-crosshair rounded-md border border-bb-border shadow-inner"
          style={{ background: fabricGradientCss(gradient) }}
        />

        {sorted.map((stop, index) => {
          const label = endLabel(stop, index);
          const active = selected?.id === stop.id;
          return (
            <div
              key={stop.id}
              className="absolute bottom-5 flex w-10 -translate-x-1/2 cursor-grab touch-none flex-col items-center active:cursor-grabbing"
              style={{ left: `${stop.position * 100}%` }}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                beginStopDrag(stop, e.clientX, e.clientY, e.pointerId);
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
            >
              <div className="flex flex-col items-center gap-0.5 pb-1">
                {label ? (
                  <span className="text-[11px] font-medium text-bb-muted">
                    {label}
                  </span>
                ) : (
                  <span className="h-[15px]" aria-hidden />
                )}
                <span
                  className={cn(
                    "h-9 w-9 rounded-lg border-2 shadow-sm",
                    active ? "border-white" : "border-white/35",
                  )}
                  style={{ backgroundColor: stop.color }}
                />
              </div>
              <span
                className={cn(
                  "mt-auto size-3.5 rotate-45 border bg-white",
                  active
                    ? "border-bb-accent shadow-[0_0_0_2px_rgba(236,2,32,0.35)]"
                    : "border-bb-border",
                )}
              />
            </div>
          );
        })}
      </div>

      {selected && (
        <div className="flex items-center gap-2 border-t border-bb-border pt-3">
          <ColorWheelTrigger
            className="h-9 w-9 shrink-0 rounded-full"
            title="Gradient stop colour"
            value={normalizeHex(selected.color)}
            onApply={(hex) => updateStop(selected.id, { color: normalizeHex(hex) })}
          />
          <button
            type="button"
            aria-label="Eyedropper"
            onClick={async () => {
              const picked = await pickScreenColor();
              if (picked) updateStop(selected.id, { color: picked });
            }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-bb-border bg-bb-surface text-bb-muted hover:text-bb-text"
          >
            <Pipette className="h-4 w-4" />
          </button>
          <label className="flex min-w-0 flex-1 items-center gap-1.5 text-[12px] text-bb-muted">
            <input
              type="number"
              min={0}
              max={100}
              value={Math.round(selected.opacity * 100)}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (!Number.isFinite(n)) return;
                updateStop(selected.id, {
                  opacity: Math.min(100, Math.max(0, n)) / 100,
                });
              }}
              className="h-8 w-14 rounded-md border border-bb-border bg-bb-panel px-2 text-right text-[12px] text-bb-text tabular-nums"
            />
            %
          </label>
          <button
            type="button"
            aria-label="Remove colour stop"
            disabled={gradient.stops.length <= 2}
            onClick={() => removeStop(selected.id)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-bb-muted hover:bg-bb-surface hover:text-bb-text disabled:opacity-30"
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Swap top and bottom colours"
            onClick={() => onChange(swapGradientEnds(gradient))}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-bb-muted hover:bg-bb-surface hover:text-bb-text"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>
        </div>
      )}

      <p className="text-[11px] leading-snug text-bb-muted">
        Drag colour stops along the bar. Click the bar to add a colour (up to{" "}
        {MAX_FABRIC_GRADIENT_STOPS}). Drag down off the bar to remove a stop.
      </p>
    </div>
  );
}