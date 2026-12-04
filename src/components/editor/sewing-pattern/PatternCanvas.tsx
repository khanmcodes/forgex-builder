"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import {
  formatPieceSize,
  MM_PER_CM,
  PATTERN_PIECES,
  type PatternPieceData,
} from "./patternData";
import { PATTERN_ZOOM_DEFAULT, usePatternViewport } from "./PatternViewportContext";
import {
  fabricGradientSvgStops,
  type FabricGradient,
} from "@/lib/fabricGradient";

type PatternCanvasProps = {
  fabricColor: string;
  colorMode: "solid" | "gradient";
  fabricGradient: FabricGradient;
};

export function PatternCanvas({
  fabricColor,
  colorMode,
  fabricGradient,
}: PatternCanvasProps) {
  const {
    zoom,
    pan,
    setPan,
    unit,
    showAnnotations,
    activeTool,
    pxPerCm,
    viewportRef,
    setZoomAnchored,
    renderZoomPercent,
    syncLayoutAtDisplayZoom,
  } = usePatternViewport();

  const dragRef = useRef<{ x: number; y: number; px: number; py: number } | null>(
    null,
  );
  const [isPanning, setIsPanning] = useState(false);
  const scale = renderZoomPercent / 100;

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (activeTool !== "hand") return;
      dragRef.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
      setIsPanning(true);
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    },
    [activeTool, pan.x, pan.y],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!dragRef.current) return;
      const dx = e.clientX - dragRef.current.x;
      const dy = e.clientY - dragRef.current.y;
      setPan({
        x: dragRef.current.px + dx,
        y: dragRef.current.py + dy,
      });
    },
    [setPan],
  );

  const onPointerUp = useCallback(() => {
    dragRef.current = null;
    setIsPanning(false);
  }, []);

  /** One dot every 5 cm in pattern space — looser, reference-style spacing. */
  const gridSize = Math.max(10, pxPerCm * 5 * scale);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    let cancelled = false;
    const alignDefault = () => {
      if (cancelled) return;
      const { width, height } = el.getBoundingClientRect();
      if (width < 10 || height < 10) {
        requestAnimationFrame(alignDefault);
        return;
      }
      syncLayoutAtDisplayZoom(PATTERN_ZOOM_DEFAULT);
    };
    alignDefault();
    return () => {
      cancelled = true;
    };
  }, [syncLayoutAtDisplayZoom, viewportRef]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onResize = () => {
      if (zoom !== PATTERN_ZOOM_DEFAULT) return;
      syncLayoutAtDisplayZoom(PATTERN_ZOOM_DEFAULT);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [zoom, syncLayoutAtDisplayZoom, viewportRef]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -10 : 10;
      setZoomAnchored((z) => z + delta);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [setZoomAnchored, viewportRef]);

  return (
    <div
      ref={viewportRef}
      className="bb-pattern-dots absolute inset-0 overflow-hidden overscroll-none pl-7 pt-6"
      style={
        {
          "--pattern-dot-size": `${gridSize}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        } as React.CSSProperties
      }
    >
      <div
        className={cn(
          "absolute left-0 top-0 size-0 origin-top-left overflow-visible will-change-transform",
          activeTool === "hand" && (isPanning ? "cursor-grabbing" : "cursor-grab"),
        )}
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
      >
        <svg
          width={105 * pxPerCm}
          height={118 * pxPerCm}
          viewBox="0 0 1050 1180"
          className="block"
          aria-label="Sewing pattern pieces"
        >
          <defs>
            <filter id="pieceShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="1" stdDeviation="1.5" floodOpacity="0.3" />
            </filter>
            {colorMode === "gradient" && (
              <linearGradient
                id="fabric-gradient-fill"
                x1="0"
                y1="0"
                x2="0"
                y2="1180"
                gradientUnits="userSpaceOnUse"
              >
                {fabricGradientSvgStops(fabricGradient).map((stop, index) => (
                  <stop
                    key={`fabric-stop-${index}`}
                    offset={stop.offset}
                    stopColor={stop.color}
                    stopOpacity={stop.opacity}
                  />
                ))}
              </linearGradient>
            )}
          </defs>
          {PATTERN_PIECES.map((piece) => (
            <PatternPiece
              key={piece.id}
              piece={piece}
              fabricFill={
                colorMode === "gradient"
                  ? "url(#fabric-gradient-fill)"
                  : fabricColor
              }
              unit={unit}
              showAnnotations={showAnnotations}
            />
          ))}
        </svg>
      </div>
    </div>
  );
}

function PatternPiece({
  piece,
  fabricFill,
  unit,
  showAnnotations,
}: {
  piece: PatternPieceData;
  fabricFill: string;
  unit: "mm" | "cm" | "in";
  showAnnotations: boolean;
}) {
  const x = piece.xCm * MM_PER_CM;
  const y = piece.yCm * MM_PER_CM;
  const w = piece.widthCm * MM_PER_CM;
  const h = piece.heightCm * MM_PER_CM;
  const cx = x + w / 2;
  const stroke = "#3a3a40";

  const path = buildPath(piece, x, y, w, h);

  const sizeLabel = formatPieceSize(
    piece.widthCm,
    piece.heightCm,
    piece.cut,
    unit,
  );

  return (
    <g filter="url(#pieceShadow)">
      <path d={path} fill={fabricFill} stroke={stroke} strokeWidth={1.2} />
      {showAnnotations && (
        <line
          x1={cx}
          y1={y}
          x2={cx}
          y2={y + h}
          stroke="#d4d4d8"
          strokeWidth={0.8}
          strokeDasharray="6 5"
          opacity={0.85}
        />
      )}
      {piece.artwork && (
        <>
          <text
            x={cx}
            y={y + h * 0.48}
            textAnchor="middle"
            fill="white"
            fontSize={16}
            fontWeight={700}
          >
            BUILD IT.
          </text>
          <text
            x={cx}
            y={y + h * 0.54}
            textAnchor="middle"
            fill="white"
            fontSize={16}
            fontWeight={700}
          >
            NOT GENERATE IT.
          </text>
        </>
      )}
      <text
        x={cx}
        y={y - 10}
        textAnchor="middle"
        fill="#e4e4e7"
        fontSize={13}
        fontWeight={500}
      >
        {piece.label}
      </text>
      {showAnnotations && (
        <text
          x={cx}
          y={y + h + 22}
          textAnchor="middle"
          fill="#94949e"
          fontSize={11}
        >
          {sizeLabel}
        </text>
      )}
    </g>
  );
}

function buildPath(
  piece: PatternPieceData,
  x: number,
  y: number,
  w: number,
  h: number,
): string {
  if (piece.kind === "rib") {
    return `M ${x + 4} ${y + 2} Q ${x + w / 2} ${y} ${x + w - 4} ${y + 2} L ${x + w - 2} ${y + h - 2} Q ${x + w / 2} ${y + h} ${x + 2} ${y + h - 2} Z`;
  }

  if (piece.kind === "sleeve") {
    const cx = x + w / 2;
    const top = piece.mirror
      ? `M ${x} ${y + h} L ${x} ${y + h * 0.28} Q ${cx} ${y} ${x + w} ${y + h * 0.28} L ${x + w} ${y + h} Z`
      : `M ${x} ${y + h} L ${x} ${y + h * 0.28} Q ${cx} ${y} ${x + w} ${y + h * 0.28} L ${x + w} ${y + h} Z`;
    return top;
  }

  const nx = x + w * 0.38;
  const nw = w * 0.24;
  return `M ${x} ${y + h} L ${x} ${y + h * 0.22} Q ${x + w * 0.12} ${y + h * 0.08} ${nx} ${y + h * 0.14}
    L ${nx} ${y + h * 0.02} Q ${x + w / 2} ${y} ${nx + nw} ${y + h * 0.02}
    L ${nx + nw} ${y + h * 0.14} Q ${x + w * 0.88} ${y + h * 0.08} ${x + w} ${y + h * 0.22}
    L ${x + w} ${y + h} Z`;
}