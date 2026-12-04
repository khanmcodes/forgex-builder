"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import {
  formatPieceSize,
  MM_PER_CM,
  patternSvgMetrics,
  PATTERN_PIECES,
  type PatternPieceData,
} from "./patternData";
import { buildPiecePath } from "./patternShapes";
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

const PIECE_STROKE = "#c5c5cc";
const CENTER_LINE = "#d4d4d8";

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

  const svgMetrics = useMemo(() => patternSvgMetrics(), []);
  const svgWidthPx = (svgMetrics.widthMm / MM_PER_CM) * pxPerCm;
  const svgHeightPx = (svgMetrics.heightMm / MM_PER_CM) * pxPerCm;
  const gradientY2 = useMemo(() => {
    const metrics = patternSvgMetrics();
    return metrics.heightMm + 200;
  }, []);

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
          width={svgWidthPx}
          height={svgHeightPx}
          viewBox={svgMetrics.viewBox}
          className="block"
          aria-label="Sewing pattern pieces"
        >
          <defs>
            <filter
              id="pieceShadow"
              x="-8%"
              y="-8%"
              width="116%"
              height="116%"
            >
              <feDropShadow
                dx="0"
                dy="1"
                stdDeviation="1.2"
                floodColor="#000000"
                floodOpacity="0.22"
              />
            </filter>
            {colorMode === "gradient" && (
              <linearGradient
                id="fabric-gradient-fill"
                x1="0"
                y1="0"
                x2="0"
                y2={gradientY2}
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

  const path = buildPiecePath(piece, x, y, w, h);

  const sizeLabel = formatPieceSize(
    piece.widthCm,
    piece.heightCm,
    piece.cut,
    unit,
  );

  const showCenterLine =
    showAnnotations && (piece.kind === "sleeve" || piece.kind === "body");

  return (
    <g filter="url(#pieceShadow)">
      <path
        d={path}
        fill={fabricFill}
        stroke={PIECE_STROKE}
        strokeWidth={1}
        strokeLinejoin="round"
      />
      {showCenterLine && (
        <line
          x1={cx}
          y1={y + (piece.kind === "body" ? h * 0.06 : h * 0.12)}
          x2={cx}
          y2={y + h - (piece.kind === "body" ? h * 0.02 : h * 0.04)}
          stroke={CENTER_LINE}
          strokeWidth={0.75}
          strokeDasharray="5 4"
          opacity={0.9}
        />
      )}
      {piece.showLogo && (
        <image
          href="/Forgex-Builder-Logo.png"
          x={cx - 34}
          y={y + h * 0.38}
          width={68}
          height={68}
          preserveAspectRatio="xMidYMid meet"
          opacity={0.94}
        />
      )}
      <text
        x={cx}
        y={y - 12}
        textAnchor="middle"
        fill="#ececef"
        fontSize={12.5}
        fontWeight={500}
      >
        {piece.label}
      </text>
      {showAnnotations && (
        <text
          x={cx}
          y={y + h + 20}
          textAnchor="middle"
          fill="#94949e"
          fontSize={10.5}
        >
          {sizeLabel}
        </text>
      )}
    </g>
  );
}