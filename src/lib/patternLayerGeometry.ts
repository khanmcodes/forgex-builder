import type { PrintTransform } from "@/lib/designDocument";

const HANDLE_HIT_MM = 6;

export type ResizeHandle = "nw" | "ne" | "sw" | "se";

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
  return (
    x >= 0 &&
    x <= transform.widthMm &&
    y >= 0 &&
    y <= transform.heightMm
  );
}

export function hitTestResizeHandle(
  localX: number,
  localY: number,
  transform: PrintTransform,
): ResizeHandle | null {
  const corners: { id: ResizeHandle; x: number; y: number }[] = [
    { id: "nw", x: transform.xMm, y: transform.yMm },
    { id: "ne", x: transform.xMm + transform.widthMm, y: transform.yMm },
    { id: "sw", x: transform.xMm, y: transform.yMm + transform.heightMm },
    {
      id: "se",
      x: transform.xMm + transform.widthMm,
      y: transform.yMm + transform.heightMm,
    },
  ];

  for (const corner of corners) {
    const dist = Math.hypot(localX - corner.x, localY - corner.y);
    if (dist <= HANDLE_HIT_MM) return corner.id;
  }
  return null;
}

export function resizeTransformFromHandle(
  start: PrintTransform,
  handle: ResizeHandle,
  pointerLocalX: number,
  pointerLocalY: number,
  lockAspect: boolean,
  aspect: number | null,
): PrintTransform {
  const { x: lx, y: ly } = pieceLocalToLayerSpace(
    pointerLocalX,
    pointerLocalY,
    start,
  );

  let xMm = start.xMm;
  let yMm = start.yMm;
  let widthMm = start.widthMm;
  let heightMm = start.heightMm;

  if (handle === "se") {
    widthMm = Math.max(5, lx);
    heightMm = Math.max(5, ly);
  } else if (handle === "sw") {
    widthMm = Math.max(5, start.widthMm - lx);
    heightMm = Math.max(5, ly);
    xMm = start.xMm + start.widthMm - widthMm;
  } else if (handle === "ne") {
    widthMm = Math.max(5, lx);
    heightMm = Math.max(5, start.heightMm - ly);
    yMm = start.yMm + start.heightMm - heightMm;
  } else {
    widthMm = Math.max(5, start.widthMm - lx);
    heightMm = Math.max(5, start.heightMm - ly);
    xMm = start.xMm + start.widthMm - widthMm;
    yMm = start.yMm + start.heightMm - heightMm;
  }

  if (lockAspect && aspect && aspect > 0) {
    if (widthMm / heightMm > aspect) {
      widthMm = heightMm * aspect;
    } else {
      heightMm = widthMm / aspect;
    }
    if (handle === "nw" || handle === "sw") {
      xMm = start.xMm + start.widthMm - widthMm;
    }
    if (handle === "nw" || handle === "ne") {
      yMm = start.yMm + start.heightMm - heightMm;
    }
  }

  return { ...start, xMm, yMm, widthMm, heightMm };
}