"use client";

import {
  layersForPiece,
  type PatternPieceId,
  type PrintLayer,
} from "@/lib/designDocument";
import { MM_PER_CM } from "./patternData";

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
        <foreignObject x={0} y={0} width={widthMm} height={heightMm}>
          <div
            style={{
              width: "100%",
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent:
                layer.align === "left"
                  ? "flex-start"
                  : layer.align === "right"
                    ? "flex-end"
                    : "center",
              fontFamily: layer.fontFamily,
              fontSize: `${(layer.fontSize / MM_PER_CM) * 10 * 0.35}mm`,
              fontWeight: layer.fontWeight,
              color: layer.fill,
              lineHeight: layer.lineHeight ?? 1.2,
              letterSpacing: layer.letterSpacing
                ? `${layer.letterSpacing}px`
                : undefined,
              overflow: "hidden",
              textAlign: layer.align,
              wordBreak: "break-word",
            }}
          >
            {layer.text}
          </div>
        </foreignObject>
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
        <>
          <rect
            x={-2}
            y={-2}
            width={widthMm + 4}
            height={heightMm + 4}
            fill="none"
            stroke="#5a7255"
            strokeWidth={1.2}
            strokeDasharray="4 3"
            pointerEvents="none"
          />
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
              x={hx - 3}
              y={hy - 3}
              width={6}
              height={6}
              fill="#ffffff"
              stroke="#5a7255"
              strokeWidth={1}
              pointerEvents="none"
            />
          ))}
        </>
      )}
    </g>
  );
}