"use client";

import { RefreshCw, Trash2 } from "lucide-react";
import {
  layersForPiece,
  type PatternPieceId,
  type PrintLayer,
  type TextPrintLayer,
} from "@/lib/designDocument";
import {
  DELETE_HANDLE_RADIUS_MM,
  deleteHandleCenter,
  RESIZE_HANDLE_SIZE_MM,
  ROTATE_HANDLE_RADIUS_MM,
  rotateHandleCenter,
} from "@/lib/patternLayerGeometry";
import {
  TEXT_PAD_X_MM,
  TEXT_PAD_Y_MM,
  textFontSizeMm,
} from "@/lib/textLayerMeasure";

/**
 * Native SVG text in pattern-mm user units — stays locked to the layer box
 * under zoom/pan. foreignObject + CSS px/mm tracks screen pixels instead and
 * turns glyphs into clipped blobs. Font capped to box height like 3D.
 */
function TextLayerSvg({
  layer,
  widthMm,
  heightMm,
}: {
  layer: TextPrintLayer;
  widthMm: number;
  heightMm: number;
}) {
  const display = layer.uppercase ? layer.text.toUpperCase() : layer.text;
  const lines = display.length ? display.split(/\n/) : [" "];
  const lh = layer.lineHeight ?? 1.2;
  const requested = textFontSizeMm(layer.fontSize);
  const innerH = Math.max(1, heightMm - TEXT_PAD_Y_MM * 2);
  // Cap to one line of the box — do not divide by lines*lh (that cancelled
  // line-height by shrinking the font as spacing grew).
  const fontMm = Math.min(requested, innerH);
  const lineHeight = fontMm * lh;
  const blockH = lineHeight * lines.length;
  const startY = heightMm / 2 - blockH / 2 + lineHeight / 2;
  const anchor =
    layer.align === "left"
      ? "start"
      : layer.align === "right"
        ? "end"
        : "middle";
  const x =
    layer.align === "left"
      ? TEXT_PAD_X_MM
      : layer.align === "right"
        ? widthMm - TEXT_PAD_X_MM
        : widthMm / 2;
  const clipId = `print-text-clip-${layer.id}`;

  return (
    <g>
      <defs>
        <clipPath id={clipId}>
          <rect x={0} y={0} width={widthMm} height={heightMm} />
        </clipPath>
      </defs>
      <g
        clipPath={`url(#${clipId})`}
        transform={
          layer.mirrored
            ? `translate(${widthMm}, 0) scale(-1, 1)`
            : undefined
        }
      >
        <text
          fontFamily={layer.fontFamily}
          fontSize={fontMm}
          fontWeight={layer.fontWeight}
          fontStyle={layer.italic ? "italic" : "normal"}
          fill={layer.fill}
          textAnchor={anchor}
          dominantBaseline="middle"
          letterSpacing={
            layer.letterSpacing ? layer.letterSpacing : undefined
          }
        >
          {lines.map((line, i) => (
            <tspan key={i} x={x} y={startY + i * lineHeight}>
              {line.length ? line : " "}
            </tspan>
          ))}
        </text>
      </g>
    </g>
  );
}

type PrintLayersOverlayProps = {
  pieceId: PatternPieceId;
  pieceXMm: number;
  pieceYMm: number;
  layers: PrintLayer[];
  patternSide: "outside" | "inside";
  selectedLayerId: string | null;
};

export function PrintLayersOverlay({
  pieceId,
  pieceXMm,
  pieceYMm,
  layers,
  patternSide,
  selectedLayerId,
}: PrintLayersOverlayProps) {
  const pieceLayers = layersForPiece(layers, pieceId, patternSide, true);

  return (
    <g transform={`translate(${pieceXMm}, ${pieceYMm})`} pointerEvents="none">
      {pieceLayers.map((layer) => (
        <PrintLayerGraphic
          key={layer.id}
          layer={layer}
          selected={layer.id === selectedLayerId}
          dimmed={!layer.visible}
        />
      ))}
    </g>
  );
}

function PrintLayerGraphic({
  layer,
  selected,
  dimmed,
}: {
  layer: PrintLayer;
  selected: boolean;
  dimmed: boolean;
}) {
  const { xMm, yMm, widthMm, heightMm, rotationDeg, opacity } = layer.transform;
  const cx = xMm + widthMm / 2;
  const cy = yMm + heightMm / 2;
  const op = (dimmed ? 0.35 : 1) * opacity;

  return (
    <g
      transform={`translate(${cx}, ${cy}) rotate(${rotationDeg}) translate(${-widthMm / 2}, ${-heightMm / 2})`}
      opacity={op}
    >
      {layer.type === "image" && (
        <image
          href={layer.src}
          x={0}
          y={0}
          width={widthMm}
          height={heightMm}
          preserveAspectRatio="xMidYMid meet"
        />
      )}
      {layer.type === "text" && (
        <TextLayerSvg layer={layer} widthMm={widthMm} heightMm={heightMm} />
      )}
      {layer.type === "shape" && layer.shapeKind === "rect" && (
        <rect
          x={0}
          y={0}
          width={widthMm}
          height={heightMm}
          fill={layer.fill}
          stroke={layer.stroke}
          strokeWidth={layer.strokeWidth * 0.35}
        />
      )}
      {layer.type === "shape" && layer.shapeKind === "circle" && (
        <ellipse
          cx={widthMm / 2}
          cy={heightMm / 2}
          rx={widthMm / 2}
          ry={heightMm / 2}
          fill={layer.fill}
          stroke={layer.stroke}
          strokeWidth={layer.strokeWidth * 0.35}
        />
      )}
      {layer.type === "shape" && layer.shapeKind === "line" && (
        <line
          x1={0}
          y1={heightMm / 2}
          x2={widthMm}
          y2={heightMm / 2}
          stroke={layer.stroke}
          strokeWidth={layer.strokeWidth * 0.35}
          strokeLinecap="round"
        />
      )}
      {selected && (
        <SelectionHandles widthMm={widthMm} heightMm={heightMm} />
      )}
    </g>
  );
}

const HANDLE_STROKE = "#3f5a3c";
const HANDLE_FILL = "#ffffff";

function SelectionHandles({
  widthMm,
  heightMm,
}: {
  widthMm: number;
  heightMm: number;
}) {
  const rotate = rotateHandleCenter({
    xMm: 0,
    yMm: 0,
    widthMm,
    heightMm,
    rotationDeg: 0,
    opacity: 1,
  });
  const del = deleteHandleCenter({
    xMm: 0,
    yMm: 0,
    widthMm,
    heightMm,
    rotationDeg: 0,
    opacity: 1,
  });
  const r = ROTATE_HANDLE_RADIUS_MM;
  const dr = DELETE_HANDLE_RADIUS_MM;
  const rotateIcon = r * 1.15;
  const deleteIcon = dr * 1.15;

  return (
    <>
      <rect
        x={-3}
        y={-3}
        width={widthMm + 6}
        height={heightMm + 6}
        fill="none"
        stroke={HANDLE_STROKE}
        strokeWidth={1.8}
        strokeDasharray="5 3"
        pointerEvents="none"
      />
      {/* Stem to rotate knob */}
      <line
        x1={widthMm / 2}
        y1={0}
        x2={rotate.x}
        y2={rotate.y}
        stroke={HANDLE_STROKE}
        strokeWidth={2.2}
        pointerEvents="none"
      />
      {/* Rotate knob + Lucide refresh icon */}
      <circle
        cx={rotate.x}
        cy={rotate.y}
        r={r}
        fill={HANDLE_FILL}
        stroke={HANDLE_STROKE}
        strokeWidth={2.2}
        pointerEvents="none"
      />
      <g
        transform={`translate(${rotate.x - rotateIcon / 2}, ${rotate.y - rotateIcon / 2})`}
        pointerEvents="none"
      >
        <RefreshCw
          width={rotateIcon}
          height={rotateIcon}
          color={HANDLE_STROKE}
          strokeWidth={2.25}
          absoluteStrokeWidth
        />
      </g>
      {/* Delete knob + Lucide trash icon */}
      <circle
        cx={del.x}
        cy={del.y}
        r={dr}
        fill={HANDLE_FILL}
        stroke="#b33a3a"
        strokeWidth={2.2}
        pointerEvents="none"
      />
      <g
        transform={`translate(${del.x - deleteIcon / 2}, ${del.y - deleteIcon / 2})`}
        pointerEvents="none"
      >
        <Trash2
          width={deleteIcon}
          height={deleteIcon}
          color="#b33a3a"
          strokeWidth={2.25}
          absoluteStrokeWidth
        />
      </g>
      {(
        [
          [0, 0],
          [widthMm, 0],
          [0, heightMm],
          [widthMm, heightMm],
        ] as const
      ).map(([hx, hy], i) => (
        <rect
          key={i}
          x={hx - RESIZE_HANDLE_SIZE_MM / 2}
          y={hy - RESIZE_HANDLE_SIZE_MM / 2}
          width={RESIZE_HANDLE_SIZE_MM}
          height={RESIZE_HANDLE_SIZE_MM}
          rx={2}
          fill={HANDLE_FILL}
          stroke={HANDLE_STROKE}
          strokeWidth={2.2}
          pointerEvents="none"
        />
      ))}
    </>
  );
}