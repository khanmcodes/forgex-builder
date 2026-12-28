"use client";

import { useLayoutEffect, useRef } from "react";
import { MM_PER_CM } from "./patternData";
import {
  PATTERN_RULER_INSET_LEFT,
  PATTERN_RULER_INSET_TOP,
  pieceLocalToGlobalMm,
} from "@/lib/patternCoordinates";
import type { TextPrintLayer } from "@/lib/designDocument";
import {
  fitTextTransformToContent,
  TEXT_PAD_X_MM,
  TEXT_PAD_Y_MM,
  TEXT_MIN_LINE_HEIGHT,
  textFontSizeMm,
} from "@/lib/textLayerMeasure";

type TextLayerInlineEditorProps = {
  layer: TextPrintLayer;
  pan: { x: number; y: number };
  scale: number;
  pxPerCm: number;
  onChange: (text: string) => void;
  onCommit: () => void;
  onCancel: (originalText: string) => void;
};

/**
 * HTML textarea laid over a text layer in screen space so the user can
 * edit content with a double-click / double-tap.
 */
export function TextLayerInlineEditor({
  layer,
  pan,
  scale,
  pxPerCm,
  onChange,
  onCommit,
  onCancel,
}: TextLayerInlineEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const originalTextRef = useRef(layer.text);
  const mmToPx = (pxPerCm / MM_PER_CM) * scale;

  const center = pieceLocalToGlobalMm(
    layer.pieceId,
    layer.transform.xMm + layer.transform.widthMm / 2,
    layer.transform.yMm + layer.transform.heightMm / 2,
  );
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.focus();
    el.select();
  }, []);

  if (!center) return null;

  // Lay out at pattern scale so zoom cannot change where words wrap.
  const { widthMm, heightMm, rotationDeg } = layer.transform;
  const left = PATTERN_RULER_INSET_LEFT + pan.x + center.xMm * mmToPx - widthMm / 2;
  const top = PATTERN_RULER_INSET_TOP + pan.y + center.yMm * mmToPx - heightMm / 2;

  return (
    <textarea
      ref={textareaRef}
      value={layer.text}
      wrap="soft"
      spellCheck={false}
      aria-label="Edit text"
      onChange={(e) => onChange(e.target.value)}
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") {
          e.preventDefault();
          onCancel(originalTextRef.current);
          return;
        }
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          onCommit();
        }
      }}
      onBlur={() => onCommit()}
      style={{
        position: "absolute",
        left,
        top,
        boxSizing: "border-box",
        width: widthMm,
        height: heightMm,
        zIndex: 40,
        margin: 0,
        padding: `${TEXT_PAD_Y_MM}px ${TEXT_PAD_X_MM}px`,
        border: 0,
        borderRadius: 2,
        resize: "none",
        overflow: "hidden",
        background: "rgba(0,0,0,0.35)",
        color: layer.fill,
        fontFamily: `${layer.fontFamily}, sans-serif`,
        fontSize: textFontSizeMm(layer.fontSize),
        fontWeight: layer.fontWeight,
        fontStyle: layer.italic ? "italic" : "normal",
        lineHeight: Math.max(TEXT_MIN_LINE_HEIGHT, layer.lineHeight ?? TEXT_MIN_LINE_HEIGHT),
        letterSpacing: layer.letterSpacing
          ? `${layer.letterSpacing}px`
          : "normal",
        textAlign: layer.align,
        textTransform: layer.uppercase ? "uppercase" : "none",
        transform: `rotate(${rotationDeg}deg) scale(${mmToPx})`,
        transformOrigin: "center center",
        outline: `${1.5 / mmToPx}px solid var(--bb-accent)`,
        boxShadow: "0 0 0 3px color-mix(in srgb, var(--bb-accent) 25%, transparent)",
        caretColor: layer.fill,
        whiteSpace: "pre-wrap",
        overflowWrap: "anywhere",
      }}
    />
  );
}

/** Apply typed text and grow/shrink the box around its centre. */
export function textLayerFromEditedContent(
  layer: TextPrintLayer,
  text: string,
): Partial<TextPrintLayer> {
  const box = fitTextTransformToContent({ ...layer, text });
  return { text, transform: { ...layer.transform, ...box } };
}
