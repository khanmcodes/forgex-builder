"use client";

import {
  layersForPiece,
  type PatternPieceId,
  type PrintLayer,
} from "@/lib/designDocument";
import {
  RESIZE_HANDLE_SIZE_MM,
  ROTATE_HANDLE_OFFSET_MM,
  ROTATE_HANDLE_RADIUS_MM,
} from "@/lib/patternLayerGeometry";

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
              fontSize: `${layer.fontSize * 0.35}mm`,
              fontWeight: layer.fontWeight,
              color: layer.fill,
              lineHeight: layer.lineHeight ?? 1.2,
              letterSpacing: layer.letterSpacing
                ? `${layer.letterSpacing}px`
                : undefined,
              overflow: "visible",
              whiteSpace: "pre-wrap",
              textAlign: layer.align,
              boxSizing: "border-box",
              padding: "2mm 3mm",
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
            x={-3}
            y={-3}
            width={widthMm + 6}
            height={heightMm + 6}
            fill="none"
            stroke="#5a7255"
            strokeWidth={1.6}
            strokeDasharray="5 3"
            pointerEvents="none"
          />
          {/* Rotate handle stem + knob above top centre */}
          <line
            x1={widthMm / 2}
            y1={0}
            x2={widthMm / 2}
            y2={-ROTATE_HANDLE_OFFSET_MM}
            stroke="#5a7255"
            strokeWidth={2}
            pointerEvents="none"
          />
          <circle
            cx={widthMm / 2}
            cy={-ROTATE_HANDLE_OFFSET_MM}
            r={ROTATE_HANDLE_RADIUS_MM}
            fill="#ffffff"
            stroke="#5a7255"
            strokeWidth={2}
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
              x={hx - RESIZE_HANDLE_SIZE_MM / 2}
              y={hy - RESIZE_HANDLE_SIZE_MM / 2}
              width={RESIZE_HANDLE_SIZE_MM}
              height={RESIZE_HANDLE_SIZE_MM}
              rx={1.5}
              fill="#ffffff"
              stroke="#5a7255"
              strokeWidth={2}
              pointerEvents="none"
            />
          ))}
        </>
      )}
    </g>
  );
}