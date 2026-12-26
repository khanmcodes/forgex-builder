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

  const widthPx = Math.max(24, layer.transform.widthMm * mmToPx / (layer.widthScale ?? 1));
  const heightPx = Math.max(20, layer.transform.heightMm * mmToPx);
  const left =
    PATTERN_RULER_INSET_LEFT + pan.x + center.xMm * mmToPx - widthPx / 2;
  const top =
    PATTERN_RULER_INSET_TOP + pan.y + center.yMm * mmToPx - heightPx / 2;
  const fontPx = Math.max(8, textFontSizeMm(layer.fontSize) * mmToPx);
  const padX = TEXT_PAD_X_MM * mmToPx;
  const padY = TEXT_PAD_Y_MM * mmToPx;

  return (
    <textarea
      ref={textareaRef}
      value={layer.text}
      rows={Math.max(1, (layer.text.match(/\n/g)?.length ?? 0) + 1)}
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
        width: widthPx,
        height: heightPx,
        zIndex: 40,
        margin: 0,
        padding: `${padY}px ${padX}px`,
        border: "1.5px solid var(--bb-accent)",
        borderRadius: 2,
        resize: "none",
        overflow: "hidden",
        background: "rgba(0,0,0,0.35)",
        color: layer.fill,
        fontFamily: layer.fontFamily,
        fontSize: fontPx,
        fontWeight: layer.fontWeight,
        fontStyle: layer.italic ? "italic" : "normal",
        lineHeight: Math.max(1.2, layer.lineHeight ?? 1.2),
        letterSpacing: layer.letterSpacing
          ? `${layer.letterSpacing * mmToPx}px`
          : "normal",
        textAlign: layer.align,
        textTransform: layer.uppercase ? "uppercase" : "none",
        transform: `rotate(${layer.transform.rotationDeg}deg) scaleX(${layer.widthScale ?? 1})`,
        transformOrigin: "center center",
        outline: "none",
        boxShadow: "0 0 0 3px color-mix(in srgb, var(--bb-accent) 25%, transparent)",
        caretColor: layer.fill,
        whiteSpace: "pre",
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
