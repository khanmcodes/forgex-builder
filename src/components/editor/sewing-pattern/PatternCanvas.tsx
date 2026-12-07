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
import { useEditorDesign } from "../EditorDesignContext";
import { PrintLayersOverlay } from "./PrintLayersOverlay";
import {
  globalMmToPieceLocal,
  hitTestPiece,
  screenToPatternMm,
} from "@/lib/patternCoordinates";
import type { PatternPieceId, PrintLayer } from "@/lib/designDocument";
import { fitImageToMm } from "@/lib/designDocument";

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
    layers,
    patternSide,
    selectedLayerId,
    selectLayer,
    updateLayerTransform,
    setActivePieceId,
    addImageLayer,
    addTextLayer,
    addShapeLayer,
    pasteImageFromClipboard,
    commitHistory,
  } = useEditorDesign();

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
    shapeKind,
  } = usePatternViewport();

  const dragRef = useRef<
    | { kind: "pan"; x: number; y: number; px: number; py: number }
    | { kind: "move"; layerId: string; startX: number; startY: number; ox: number; oy: number }
    | null
  >(null);
  const [isPanning, setIsPanning] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const pendingPlaceRef = useRef<{ xMm: number; yMm: number; pieceId: PatternPieceId } | null>(
    null,
  );
  const scale = renderZoomPercent / 100;

  const svgMetrics = useMemo(() => patternSvgMetrics(), []);
  const svgWidthPx = (svgMetrics.widthMm / MM_PER_CM) * pxPerCm;
  const svgHeightPx = (svgMetrics.heightMm / MM_PER_CM) * pxPerCm;
  const gradientY2 = useMemo(() => {
    const metrics = patternSvgMetrics();
    return metrics.heightMm + 200;
  }, []);

  const patternPointFromEvent = useCallback(
    (clientX: number, clientY: number) => {
      const el = viewportRef.current;
      if (!el) return null;
      return screenToPatternMm(
        clientX,
        clientY,
        el.getBoundingClientRect(),
        pan,
        scale,
        pxPerCm,
      );
    },
    [pan, pxPerCm, scale, viewportRef],
  );

  const hitTestLayer = useCallback(
    (xMm: number, yMm: number): PrintLayer | null => {
      const pieceId = hitTestPiece(xMm, yMm);
      if (!pieceId) return null;
      const local = globalMmToPieceLocal(pieceId, xMm, yMm);
      if (!local) return null;
      const candidates = layers
        .filter((l) => l.pieceId === pieceId && l.side === patternSide && l.visible)
        .sort((a, b) => b.zIndex - a.zIndex);
      for (const layer of candidates) {
        const { xMm: lx, yMm: ly, widthMm, heightMm } = layer.transform;
        if (
          local.xMm >= lx &&
          local.xMm <= lx + widthMm &&
          local.yMm >= ly &&
          local.yMm <= ly + heightMm
        ) {
          return layer;
        }
      }
      return null;
    },
    [layers, patternSide],
  );

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (activeTool === "hand") {
        dragRef.current = { kind: "pan", x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
        setIsPanning(true);
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        return;
      }

      const pt = patternPointFromEvent(e.clientX, e.clientY);
      if (!pt) return;

      const pieceId = hitTestPiece(pt.xMm, pt.yMm);
      if (pieceId) setActivePieceId(pieceId);

      if (activeTool === "select") {
        const layer = hitTestLayer(pt.xMm, pt.yMm);
        if (layer) {
          selectLayer(layer.id);
          dragRef.current = {
            kind: "move",
            layerId: layer.id,
            startX: pt.xMm,
            startY: pt.yMm,
            ox: layer.transform.xMm,
            oy: layer.transform.yMm,
          };
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        } else {
          selectLayer(null);
        }
        return;
      }

      if (activeTool === "text" && pieceId) {
        const local = globalMmToPieceLocal(pieceId, pt.xMm, pt.yMm);
        if (local) {
          addTextLayer({
            pieceId,
            side: patternSide,
            atMm: { xMm: local.xMm - 60, yMm: local.yMm - 20 },
          });
        }
        return;
      }

      if (activeTool === "shapes" && pieceId) {
        const local = globalMmToPieceLocal(pieceId, pt.xMm, pt.yMm);
        if (local) {
          addShapeLayer({
            shapeKind,
            pieceId,
            side: patternSide,
            atMm: { xMm: local.xMm - 30, yMm: local.yMm - 30 },
          });
        }
        return;
      }

      if (activeTool === "image" && pieceId) {
        const local = globalMmToPieceLocal(pieceId, pt.xMm, pt.yMm);
        if (local) {
          pendingPlaceRef.current = {
            pieceId,
            xMm: local.xMm - 40,
            yMm: local.yMm - 40,
          };
          fileRef.current?.click();
        }
      }
    },
    [
      activeTool,
      addShapeLayer,
      addTextLayer,
      hitTestLayer,
      pan.x,
      pan.y,
      patternPointFromEvent,
      patternSide,
      selectLayer,
      setActivePieceId,
    ],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;

      if (drag.kind === "pan") {
        const dx = e.clientX - drag.x;
        const dy = e.clientY - drag.y;
        setPan({ x: drag.px + dx, y: drag.py + dy });
        return;
      }

      if (drag.kind === "move") {
        const pt = patternPointFromEvent(e.clientX, e.clientY);
        if (!pt) return;
        const layer = layers.find((l) => l.id === drag.layerId);
        if (!layer) return;
        const piece = PATTERN_PIECES.find((p) => p.id === layer.pieceId);
        if (!piece) return;
        const startLocal = globalMmToPieceLocal(layer.pieceId, drag.startX, drag.startY);
        const nowLocal = globalMmToPieceLocal(layer.pieceId, pt.xMm, pt.yMm);
        if (!startLocal || !nowLocal) return;
        const dx = nowLocal.xMm - startLocal.xMm;
        const dy = nowLocal.yMm - startLocal.yMm;
        updateLayerTransform(
          drag.layerId,
          { xMm: drag.ox + dx, yMm: drag.oy + dy },
          false,
        );
      }
    },
    [layers, patternPointFromEvent, setPan, updateLayerTransform],
  );

  const onPointerUp = useCallback(() => {
    if (dragRef.current?.kind === "move") {
      commitHistory();
    }
    dragRef.current = null;
    setIsPanning(false);
  }, [commitHistory]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onKey = async (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "v") {
        const items = await navigator.clipboard.read?.().catch(() => null);
        if (items) {
          for (const item of items) {
            for (const type of item.types) {
              if (type.startsWith("image/")) {
                const blob = await item.getType(type);
                const file = new File([blob], "paste.png", { type });
                await pasteImageFromClipboard(file);
                return;
              }
            }
          }
        }
      }
    };
    el.addEventListener("keydown", onKey);
    el.tabIndex = 0;
    return () => el.removeEventListener("keydown", onKey);
  }, [pasteImageFromClipboard, viewportRef]);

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

  const onFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    const place = pendingPlaceRef.current;
    pendingPlaceRef.current = null;
    if (!file || !place) return;
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result);
      const img = new Image();
      img.onload = () => {
        const { widthMm, heightMm } = fitImageToMm(img.naturalWidth, img.naturalHeight);
        addImageLayer({
          src,
          naturalSize: { w: img.naturalWidth, h: img.naturalHeight },
          pieceId: place.pieceId,
          side: patternSide,
          atMm: { xMm: place.xMm, yMm: place.yMm },
        });
        void widthMm;
        void heightMm;
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      ref={viewportRef}
      className="bb-pattern-dots absolute inset-0 overflow-hidden overscroll-none pl-7 pt-6 outline-none"
      style={
        {
          "--pattern-dot-size": `${gridSize}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        } as React.CSSProperties
      }
    >
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={onFilePick}
      />
      <div
        className={cn(
          "absolute left-0 top-0 size-0 origin-top-left overflow-visible will-change-transform",
          activeTool === "hand" && (isPanning ? "cursor-grabbing" : "cursor-grab"),
          activeTool === "select" && "cursor-default",
          (activeTool === "image" || activeTool === "text" || activeTool === "shapes") &&
            "cursor-crosshair",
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
              showDecorLogo={
                !!piece.showLogo &&
                !layers.some((l) => l.pieceId === piece.id && l.visible)
              }
            />
          ))}
          {PATTERN_PIECES.map((piece) => {
            const x = piece.xCm * MM_PER_CM;
            const y = piece.yCm * MM_PER_CM;
            return (
              <PrintLayersOverlay
                key={`prints-${piece.id}`}
                pieceId={piece.id as PatternPieceId}
                pieceXMm={x}
                pieceYMm={y}
                layers={layers}
                patternSide={patternSide}
                selectedLayerId={selectedLayerId}
              />
            );
          })}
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
  showDecorLogo,
}: {
  piece: PatternPieceData;
  fabricFill: string;
  unit: "mm" | "cm" | "in";
  showAnnotations: boolean;
  showDecorLogo: boolean;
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
      {showDecorLogo && (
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