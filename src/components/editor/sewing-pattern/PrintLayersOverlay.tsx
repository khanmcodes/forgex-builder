"use client";

import { textBackgroundRadius } from "@/lib/designDocument";

import { imageFrame } from "@/lib/printImageFrame";
import {
  imageFlipTransform,
  layersForPiece,
  type PatternPieceId,
  type PrintLayer,
  type TextPrintLayer,
} from "@/lib/designDocument";
import {
  getTextLayerSvgLayout,
  svgLetterSpacingValue,
} from "@/lib/textLayerSvgShared";
import { MM_PER_CM, ALL_PATTERN_PIECES } from "./patternData";
import { needsStitchReview } from "./printBounds";
import { buildPiecePath } from "./patternShapes";

/**
 * Native SVG text in pattern-mm user units — stays locked to the layer box
 * under zoom/pan. Uses alphabetic baseline + a fixed offset (not
 * dominantBaseline="middle") so Safari/WebKit matches Chromium.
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
  const clipId = `print-text-clip-${layer.id}`;
  const {
    lines,
    fontMm,
    lineHeight,
    firstBaselineY,
    anchor,
    x,
  } = getTextLayerSvgLayout(layer, widthMm, heightMm, clipId);
  const letterSpacing = svgLetterSpacingValue(layer);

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
        {layer.backgroundColor && <rect width={widthMm} height={heightMm} fill={layer.backgroundColor} fillOpacity={layer.backgroundOpacity ?? 1} rx={textBackgroundRadius(layer)} />}
        <text
          stroke={layer.outlineColor}
          strokeWidth={layer.outlineColor ? layer.outlineWidth ?? 0.6 : 0}
          strokeLinejoin="round"
          paintOrder="stroke fill"
          xmlSpace="preserve"
          fontFamily={layer.fontFamily}
          fontSize={fontMm}
          fontWeight={layer.fontWeight}
          fontStyle={layer.italic ? "italic" : "normal"}
          fill={layer.fill}
          textAnchor={anchor}
          // Explicit alphabetic — Safari ignores "middle" and would otherwise
          // treat our centred y as the baseline, pushing glyphs out of the box.
          dominantBaseline="alphabetic"
          letterSpacing={letterSpacing}
        >
          {lines.map((line, i) => (
            <tspan
              key={i}
              x={x}
              y={firstBaselineY + i * lineHeight}
              dominantBaseline="alphabetic"
            >
              {line.length ? line : " "}
            </tspan>
          ))}
        </text>
      </g>
    </g>
  );
}

type PrintLayersOverlayProps = {
  selectionId?: string;
  pieceId: PatternPieceId;
  pieceXMm: number;
  pieceYMm: number;
  layers: PrintLayer[];
  patternSide: "outside" | "inside";
  /** Hide SVG text while the HTML inline editor is open over this layer. */
  editingTextId?: string | null;
};

export function PrintLayersOverlay({
  selectionId,
  pieceId,
  pieceXMm,
  pieceYMm,
  layers,
  patternSide,
  editingTextId = null,
}: PrintLayersOverlayProps) {
  const pieceLayers = layersForPiece(layers, pieceId, patternSide, true);
  const piece = ALL_PATTERN_PIECES.find((p) => p.id === pieceId);
  const widthMm = (piece?.widthCm ?? 10) * MM_PER_CM;
  const heightMm = (piece?.heightCm ?? 10) * MM_PER_CM;
  const clipId = `piece-print-clip-${pieceId}`;
  const outline =
    piece != null ? buildPiecePath(piece, 0, 0, widthMm, heightMm) : null;

  return (
    <g transform={`translate(${pieceXMm}, ${pieceYMm})`} pointerEvents="none">
      {outline && (
        <defs>
          <clipPath id={clipId}>
            <path d={outline} />
          </clipPath>
        </defs>
      )}
      <g clipPath={outline ? `url(#${clipId})` : undefined}>
        {pieceLayers.map((layer) => (
          <PrintLayerGraphic
            key={layer.id}
            layer={layer}
            dimmed={!layer.visible}
            hideText={layer.id === editingTextId}
          />
        ))}
      </g>
      {/* Keep unresolved placement warnings visible even after deselection. */}
      {pieceLayers.map(layer => {
        if (layer.id === selectionId || !needsStitchReview(layer)) return null;
        const { xMm, yMm, widthMm, heightMm, rotationDeg } = layer.transform;
        return <rect key={layer.id} x={xMm} y={yMm} width={widthMm} height={heightMm}
          transform={`rotate(${rotationDeg} ${xMm + widthMm / 2} ${yMm + heightMm / 2})`}
          fill="none" stroke="#ef233c" strokeWidth={2} vectorEffect="non-scaling-stroke" />;
      })}
    </g>
  );
}

export function PrintLayerGraphic({
  layer,
  dimmed,
  hideText,
}: {
  layer: PrintLayer;
  dimmed: boolean;
  hideText?: boolean;
}) {
  const { xMm, yMm, widthMm, heightMm, rotationDeg, opacity } = layer.transform;
  const cx = xMm + widthMm / 2;
  const cy = yMm + heightMm / 2;
  const frame = layer.type === "image" ? imageFrame(layer) : null;
  const frameId = `image-frame-${layer.id}`;
  const op = (dimmed ? 0.35 : 1) * opacity;

  return (
    <g
      transform={`translate(${cx}, ${cy}) rotate(${rotationDeg}) translate(${-widthMm / 2}, ${-heightMm / 2})`}
      opacity={op}
    >
      {layer.type === "image" && frame && (
        <g clipPath={`url(#${frameId})`}>
          <defs>
            <clipPath id={frameId}>
              <rect width={widthMm} height={heightMm} rx={frame.radius} />
            </clipPath>
          </defs>
          {layer.backgroundColor && <rect width={widthMm} height={heightMm} fill={layer.backgroundColor} fillOpacity={layer.backgroundOpacity ?? 1} rx={0} />}
          <image href={layer.src} transform={imageFlipTransform(layer)}
            x={frame.x} y={frame.y} width={frame.width} height={frame.height}
            preserveAspectRatio="xMidYMid meet" />
        </g>
      )}
      {layer.type === "text" && !hideText && (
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
      {layer.type === "shape" &&
        layer.shapeKind === "circle" && (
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
    </g>
  );
}
