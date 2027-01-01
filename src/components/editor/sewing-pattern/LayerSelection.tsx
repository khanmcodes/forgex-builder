"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  Copy, Crop, FlipHorizontal2, FlipVertical2, RotateCw, RotateCwSquare,
  StrokeLineJoinRound, Trash2, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { PrintLayer } from "@/lib/designDocument";
import { resizePrintLayer, type ResizeHandle } from "@/lib/patternLayerGeometry";
import { PATTERN_DOCK_SPACE } from "./PatternViewportContext";
import { MM_PER_UNIT, type PatternUnit } from "./patternData";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { LayerOrderButtons } from "../LayerOrderButtons";
import { ImageCornerControl } from "../ImageCornerControl";
import { canMirrorSleeve, SleeveMirrorButton } from "../SleeveMirrorButton";
import { needsStitchReview } from "./printBounds";
import { useEditorDesign } from "../EditorDesignContext";

type Grip = ResizeHandle | "rotate";
type Gesture = {
  id: number;
  grip: Grip;
  layer: PrintLayer;
  x: number;
  y: number;
  angle: number;
  changed: boolean;
};

const grips = ["nw", "ne", "se", "sw", "w", "e", "n", "s"] as const;

function Action({ label, icon: Icon, danger, pressed, onClick }: {
  label: string;
  icon: LucideIcon;
  danger?: boolean;
  pressed?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" aria-label={label} data-tooltip={label} aria-pressed={pressed}
      className={cn("bb-button grid size-8 shrink-0 place-items-center", danger && "bb-danger")}
      onClick={onClick}>
      <Icon size={17} strokeWidth={1.9} />
    </button>
  );
}

function resizeCursor(handle: ResizeHandle, degrees: number) {
  const angle = { e: 0, w: 0, nw: 45, se: 45, s: 90, n: 90, ne: 135, sw: 135 }[handle];
  const index = ((Math.round((angle + degrees) / 45) % 4) + 4) % 4;
  return ["ew-resize", "nwse-resize", "ns-resize", "nesw-resize"][index];
}

type Props = {
  onPlacementEnd?: (id: string) => void;
  layer: PrintLayer;
  centerX: number;
  centerY: number;
  pxPerMm: number;
  unit: PatternUnit;
  viewport: React.RefObject<HTMLDivElement | null>;
};

/** Screen-space controls: zoom affects the print, never the size of the tools. */
export function LayerSelection({ onPlacementEnd, layer, centerX, centerY, pxPerMm, viewport, unit = "cm" }: Props) {
  const { updateLayer, updateLayerTransform, removeLayer, duplicateLayer, commitHistory } = useEditorDesign();
  const gesture = useRef<Gesture | null>(null);
  const [dragging, setDragging] = useState<Grip | null>(null);
  const [corners, setCorners] = useState(false);
  const [bounds, setBounds] = useState({ width: Infinity, height: Infinity });
  const t = layer.transform;
  const clipping = needsStitchReview(layer);

  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      setBounds({
        width: entry.contentRect.width,
        height: Math.max(0, entry.contentRect.height - PATTERN_DOCK_SPACE),
      });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [viewport]);

  function resetCrop() {
    if (layer.type !== "image") return;
    const { w, h } = layer.naturalSize;
    const ratio = w > 0 && h > 0 ? w / h : t.widthMm / t.heightMm;
    const widthMm = Math.min(t.widthMm, t.heightMm * ratio);
    const heightMm = widthMm / ratio;
    updateLayer(layer.id, { crop: undefined, transform: {
      ...t, widthMm, heightMm, xMm: t.xMm + (t.widthMm - widthMm) / 2, yMm: t.yMm + (t.heightMm - heightMm) / 2,
    } });
  }

  const width = Math.max(38, t.widthMm * pxPerMm);
  const height = Math.max(38, t.heightMm * pxPerMm);
  const radians = t.rotationDeg * Math.PI / 180;
  const halfHeight = (Math.abs(Math.sin(radians)) * width + Math.abs(Math.cos(radians)) * height) / 2;
  const offset = height / 2 + 32;
  const fitsKnob = (direction: number) => {
    const x = centerX - direction * offset * Math.sin(radians);
    const y = centerY + direction * offset * Math.cos(radians);
    return x >= 20 && x <= bounds.width - 20 && y >= 20 && y <= bounds.height - 20;
  };
  const knobAbove = !fitsKnob(1) && fitsKnob(-1);
  const knobY = (knobAbove ? -offset : offset) * Math.cos(radians);
  // Five standard actions, plus sleeve and image-specific controls. Wrap on
  // narrow panes without shrinking the icons or covering the resize grips.
  const count = 5 + Number(canMirrorSleeve(layer)) + (layer.type === "image" ? 3 + Number(!!layer.crop) : 0);
  const available = Math.max(0, bounds.width - 16);
  const columns = Math.max(1, Math.floor((available - 8) / 34));
  const rows = Math.max(1, Math.ceil(count / columns));
  const toolbarWidth = Math.min(available, 8 + 34 * Math.ceil(count / rows));
  const toolbarHeight = 8 + 34 * rows;
  const toolbarLeft = Math.max(8, Math.min(centerX - toolbarWidth / 2, bounds.width - toolbarWidth - 8));
  const above = centerY + Math.min(-halfHeight - 20, knobY - 32) - toolbarHeight;
  const below = centerY + Math.max(halfHeight + 20, knobY + 30);
  const preferredTop = above < 8 && below + toolbarHeight + 6 < bounds.height ? below : above;
  const toolbarTop = Math.max(8, Math.min(preferredTop, bounds.height - toolbarHeight - 8));
  if (!dragging && (centerY + halfHeight < 0 || centerY - halfHeight > bounds.height)) return null;
  const angleAt = (e: ReactPointerEvent) => {
    const rect = viewport.current!.getBoundingClientRect();
    return Math.atan2(e.clientY - rect.top - centerY, e.clientX - rect.left - centerX) * 180 / Math.PI;
  };

  function begin(e: ReactPointerEvent<HTMLButtonElement>, grip: Grip) {
    if (e.button !== 0 || !e.isPrimary || gesture.current) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    gesture.current = {
      id: e.pointerId, grip, layer, x: e.clientX, y: e.clientY,
      angle: angleAt(e), changed: false,
    };
    setDragging(grip);
  }

  function move(e: ReactPointerEvent) {
    const start = gesture.current;
    if (!start || start.id !== e.pointerId) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (!start.changed && Math.hypot(dx, dy) < 2) return;
    // Every movement belongs to the same undo step, committed on release.
    if (start.grip === "rotate") {
      const delta = angleAt(e) - start.angle;
      let rotationDeg = start.layer.transform.rotationDeg + ((delta + 540) % 360) - 180;
      if (e.shiftKey) rotationDeg = Math.round(rotationDeg / 15) * 15;
      rotationDeg = Math.round(rotationDeg * 10) / 10;
      updateLayer(layer.id, { transform: { ...start.layer.transform, rotationDeg } }, false);
    } else {
      const patch = resizePrintLayer(start.layer, start.grip, dx / pxPerMm, dy / pxPerMm, e.shiftKey);
      updateLayer(layer.id, patch, false);
    }
    start.changed = true;
  }

  function finish(e: ReactPointerEvent) {
    if (gesture.current?.id !== e.pointerId) return;
    if (gesture.current.changed) {
      commitHistory();
      if (e.type === "pointerup") onPlacementEnd?.(layer.id);
    }
    gesture.current = null;
    setDragging(null);
  }

  const mmPerUnit = MM_PER_UNIT[unit];
  const dimension = (mm: number) => Number((mm / mmPerUnit).toFixed(unit === "mm" ? 1 : 2));
  const feedback = dragging === "rotate"
    ? `${Number(t.rotationDeg.toFixed(1))}°`
    : `W ${dimension(t.widthMm)}  ×  H ${dimension(t.heightMm)} ${unit}`;

  return (
    <div data-keep-layer-selection data-selection-controls className="pointer-events-none absolute inset-0 z-20 select-none"
      onPointerDown={e => e.stopPropagation()} onPointerMove={move}
      onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}>
      <div className="absolute" style={{
        left: centerX, top: centerY, width, height,
        transform: `translate(-50%, -50%) rotate(${t.rotationDeg}deg)`,
        outline: clipping ? "3px solid #ef233c" : "2px solid #7164ed",
        boxShadow: clipping ? "0 0 0 4px rgb(255 255 255 / 85%)" : "0 0 0 3px rgb(0 0 0 / 12%)",
      }}>
        {grips.map(grip => {
          const corner = grip.length === 2;
          const horizontal = grip === "w" || grip === "e";
          if (!corner && !horizontal && layer.type !== "image") return null;
          const shortEdge = !corner && (horizontal ? height : width) < 56;
          const action = corner ? "Resize" : layer.type === "image" ? "Crop" : "Adjust width";
          const side = [grip.includes("n") ? "top" : grip.includes("s") ? "bottom" : "", grip.includes("w") ? "left" : grip.includes("e") ? "right" : ""].filter(Boolean).join(" ");
          const length = Math.min(26, (horizontal ? height : width) - 25);
          return (
            <button type="button" key={grip} aria-label={`${action} from ${side}`}
              data-grip={grip}
              onKeyDown={e => {
                const direction = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1
                  : e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : 0;
                if (!direction) return;
                e.preventDefault();
                e.stopPropagation();
                const step = direction * (e.shiftKey ? 10 : 1);
                const dx = e.key === "ArrowLeft" || e.key === "ArrowRight" ? step : 0;
                const dy = dx ? 0 : step;
                const patch = resizePrintLayer(layer, grip, dx, dy, false);
                updateLayer(layer.id, patch);
              }}
              onPointerDown={e => begin(e, grip)}
              style={{
                left: grip.includes("w") ? 0 : grip.includes("e") ? "100%" : "50%",
                top: grip.includes("n") ? 0 : grip.includes("s") ? "100%" : "50%",
                // Move short edge handles away from the corners to keep all touch targets usable.
                marginLeft: shortEdge && horizontal ? (grip === "w" ? -16 : 16) : 0,
                marginTop: shortEdge && !horizontal ? (grip === "n" ? -16 : 16) : 0,
                cursor: resizeCursor(grip, t.rotationDeg),
              }}
              className={`group absolute grid size-6 -translate-x-1/2 -translate-y-1/2 touch-none place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-white ${dragging && dragging !== grip ? "pointer-events-none opacity-0" : "pointer-events-auto"}`}>
              <span style={{ width: corner ? 14 : horizontal ? 8 : length, height: corner ? 14 : horizontal ? length : 8 }}
                className={`rounded-full border border-black/30 shadow-md motion-safe:transition-transform motion-safe:group-hover:scale-105 ${dragging === grip ? "bg-bb-accent" : "bg-white"}`} />
            </button>
          );
        })}
        <button type="button" data-tooltip="Free rotate · Shift snaps to 15°" aria-label="Free rotate"
          data-grip="rotate" onPointerDown={e => begin(e, "rotate")}
          onKeyDown={e => {
            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
            e.preventDefault();
            e.stopPropagation();
            updateLayerTransform(layer.id, { rotationDeg: t.rotationDeg + (e.key === "ArrowRight" ? 1 : -1) * (e.shiftKey ? 15 : 1) });
          }}
          style={knobAbove ? { bottom: "calc(100% + 18px)" } : { top: "calc(100% + 18px)" }}
          className={`pointer-events-auto absolute left-1/2 grid size-7 -translate-x-1/2 touch-none cursor-grab place-items-center bb-button bb-surface-button rounded-full shadow-md active:cursor-grabbing ${dragging && dragging !== "rotate" ? "opacity-0" : ""}`}>
          <RotateCw size={15} strokeWidth={2} />
        </button>
      </div>
      {dragging ? (
        <div className="absolute whitespace-nowrap rounded-lg border border-bb-border bg-bb-panel px-3 py-2 text-xs font-medium tabular-nums text-bb-text shadow-lg"
          style={{ left: Math.max(6, Math.min(centerX - 72, bounds.width - 158)), top: Math.max(6, centerY - halfHeight - 50) }}>
          {feedback}
        </div>
      ) : (
        <div className="pointer-events-auto absolute" style={{ left: toolbarLeft, top: toolbarTop, width: toolbarWidth }}>
          <div role="group" aria-label="Layer actions"
            className="flex flex-wrap items-center justify-center gap-0.5 rounded-xl border border-bb-border bg-bb-panel p-1 text-bb-text shadow-lg">
            <Action label="Duplicate" icon={Copy} onClick={() => duplicateLayer(layer.id)} />
            <LayerOrderButtons id={layer.id} />
            {layer.type === "image" && (
              <>
                <Action label="Flip horizontally" icon={FlipHorizontal2} pressed={!!layer.mirrored}
                  onClick={() => updateLayer(layer.id, { mirrored: !layer.mirrored })} />
                <Action label="Flip vertically" icon={FlipVertical2} pressed={!!layer.flippedVertical}
                  onClick={() => updateLayer(layer.id, { flippedVertical: !layer.flippedVertical })} />
                <Popover open={corners} onOpenChange={setCorners}>
                  <PopoverTrigger type="button" aria-label="Round corners" data-tooltip="Round corners"
                    className="bb-button grid size-8 shrink-0 place-items-center">
                    <StrokeLineJoinRound size={17} strokeWidth={1.9} />
                  </PopoverTrigger>
                  <PopoverContent data-keep-layer-selection data-selection-controls aria-label="Corner radius"
                    className="pointer-events-auto w-56 max-w-[var(--available-width)] bg-bb-panel p-3 text-xs text-bb-text">
                    <ImageCornerControl layer={layer} onClose={() => setCorners(false)} />
                  </PopoverContent>
                </Popover>
                {layer.crop && <Action label="Reset crop" icon={Crop} onClick={resetCrop} />}
              </>
            )}
            {canMirrorSleeve(layer) && <SleeveMirrorButton layer={layer} compact />}
            <Action label="Rotate 90° clockwise" icon={RotateCwSquare}
              onClick={() => updateLayerTransform(layer.id, { rotationDeg: t.rotationDeg + 90 })} />
            <Action label="Delete" danger icon={Trash2} onClick={() => removeLayer(layer.id)} />
          </div>
        </div>
      )}
    </div>
  );
}
