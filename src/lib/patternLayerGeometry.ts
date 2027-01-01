import type { ImagePrintLayer, PrintLayer, PrintTransform } from "@/lib/designDocument";
import { imageFrame } from "./printImageFrame";
import { measureTextLayerBoxMm } from "./textLayerMeasure";

export type ResizeHandle = "nw" | "ne" | "sw" | "se" | "n" | "s" | "w" | "e";

/** Piece-local point → layer box space (unrotated, origin top-left). */
export function pieceLocalToLayerSpace(
  localX: number,
  localY: number,
  transform: PrintTransform,
): { x: number; y: number } {
  const cx = transform.xMm + transform.widthMm / 2;
  const cy = transform.yMm + transform.heightMm / 2;
  const rad = (-transform.rotationDeg * Math.PI) / 180;
  const dx = localX - cx;
  const dy = localY - cy;
  const rx = dx * Math.cos(rad) - dy * Math.sin(rad);
  const ry = dx * Math.sin(rad) + dy * Math.cos(rad);
  return { x: rx + transform.widthMm / 2, y: ry + transform.heightMm / 2 };
}

export function hitTestLayerBody(
  localX: number,
  localY: number,
  transform: PrintTransform,
): boolean {
  const { x, y } = pieceLocalToLayerSpace(localX, localY, transform);
  // Slight padding so thin lines / small text are easier to grab.
  const pad = 3;
  return (
    x >= -pad &&
    x <= transform.widthMm + pad &&
    y >= -pad &&
    y <= transform.heightMm + pad
  );
}

/** Move the centre by the local offset of the new box, rotated back onto the sheet. */
export function resizeFromAnchor(
  start: PrintTransform, handle: ResizeHandle, widthMm: number, heightMm: number,
): PrintTransform {
  const dx = (widthMm - start.widthMm) / 2;
  const dy = (heightMm - start.heightMm) / 2;
  const x = handle.includes("w") ? -dx : handle.includes("e") ? dx : 0;
  const y = handle.includes("n") ? -dy : handle.includes("s") ? dy : 0;
  const angle = start.rotationDeg * Math.PI / 180;
  return {
    ...start, widthMm, heightMm,
    xMm: start.xMm - dx + x * Math.cos(angle) - y * Math.sin(angle),
    yMm: start.yMm - dy + x * Math.sin(angle) + y * Math.cos(angle),
  };
}

function cropFromEdge(layer: ImagePrintLayer, edge: ResizeHandle, widthMm: number, heightMm: number) {
  const frame = imageFrame(layer);
  const { widthMm: w, heightMm: h } = layer.transform;
  // Keep pixels stationary while cropping. If the frame outgrows the
  // source, zoom just enough to fill it without stretching the artwork.
  const zoom = Math.max(1, widthMm / frame.width, heightMm / frame.height);
  const cropAxis = (offset: number, size: number, old: number, next: number, fromStart: boolean, fromEnd: boolean) => {
    const span = Math.min(1, next / (size * zoom));
    const origin = fromStart ? (old - offset) / size - span
      : fromEnd ? -offset / size : (old / 2 - offset) / size - span / 2;
    return { origin: Math.min(1 - span, Math.max(0, origin)), span };
  };
  const left = layer.mirrored ? "e" : "w";
  const top = layer.flippedVertical ? "s" : "n";
  const x = cropAxis(frame.x, frame.width, w, widthMm, edge === left, edge === (layer.mirrored ? "w" : "e"));
  const y = cropAxis(frame.y, frame.height, h, heightMm, edge === top, edge === (layer.flippedVertical ? "n" : "s"));
  return { x: x.origin, y: y.origin, w: x.span, h: y.span };
}

/** Pointer deltas in sheet millimetres, always relative to the drag start. */
export function resizePrintLayer(layer: PrintLayer, handle: ResizeHandle, dx: number, dy: number, shift: boolean): Partial<PrintLayer> {
  const start = layer.transform;
  const { widthMm: w, heightMm: h } = start;
  const angle = start.rotationDeg * Math.PI / 180;
  const localX = dx * Math.cos(angle) + dy * Math.sin(angle);
  const localY = dy * Math.cos(angle) - dx * Math.sin(angle);
  const dw = handle.includes("w") ? -localX : handle.includes("e") ? localX : 0;
  const dh = handle.includes("n") ? -localY : handle.includes("s") ? localY : 0;
  const corner = handle.length === 2;
  let width = handle === "n" || handle === "s" ? w : Math.max(5, w + dw);
  let height = handle === "e" || handle === "w" ? h : Math.max(5, h + dh);
  if (corner && (layer.type !== "shape" || shift)) {
    const factor = Math.max(5 / Math.min(w, h), 1 + (dw * w + dh * h) / (w * w + h * h));
    width = w * factor;
    height = h * factor;
  }
  if (layer.type === "text") {
    const fontSize = corner ? Math.max(1, layer.fontSize * width / w) : layer.fontSize;
    const fixedWidth = layer.fixedWidth || handle === "w" || handle === "e";
    const box = measureTextLayerBoxMm({ ...layer, fontSize }, fixedWidth ? width : undefined);
    return {
      fontSize,
      fixedWidth,
      transform: resizeFromAnchor(start, handle, box.widthMm, box.heightMm),
    };
  }
  const transform = resizeFromAnchor(start, handle, width, height);
  if (layer.type === "image" && !corner) {
    return { transform, crop: cropFromEdge(layer, handle, width, height) };
  }
  return { transform };
}
