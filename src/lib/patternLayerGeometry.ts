import type { PrintTransform } from "@/lib/designDocument";

/** Corner / knob hit radius — keep modest so nearby layers stay easy to grab. */
const HANDLE_HIT_MM = 18;
/** Distance above the top edge (in layer space) for rotate / delete knobs. */
export const ROTATE_HANDLE_OFFSET_MM = 46.8;
/** Horizontal gap from box centre to the delete knob (right of rotate). */
export const DELETE_HANDLE_GAP_MM = 37.7;
/** Visual size of corner resize knobs (mm in pattern space). */
export const RESIZE_HANDLE_SIZE_MM = 20.28;
/** Visual radius of rotate / delete knobs. */
export const ROTATE_HANDLE_RADIUS_MM = 13.52;
export const DELETE_HANDLE_RADIUS_MM = 13.52;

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
  // Slight padding so thin lines / small text are easier to grab.
  const pad = 3;
  return (
    x >= -pad &&
    x <= transform.widthMm + pad &&
    y >= -pad &&
    y <= transform.heightMm + pad
  );
}

export function hitTestResizeHandle(
  localX: number,
  localY: number,
  transform: PrintTransform,
): ResizeHandle | null {
  const { x, y } = pieceLocalToLayerSpace(localX, localY, transform);
  const corners: { id: ResizeHandle; x: number; y: number }[] = [
    { id: "nw", x: 0, y: 0 },
    { id: "ne", x: transform.widthMm, y: 0 },
    { id: "sw", x: 0, y: transform.heightMm },
    { id: "se", x: transform.widthMm, y: transform.heightMm },
  ];

  for (const corner of corners) {
    const dist = Math.hypot(x - corner.x, y - corner.y);
    if (dist <= HANDLE_HIT_MM) return corner.id;
  }
  return null;
}

export function rotateHandleCenter(transform: PrintTransform): {
  x: number;
  y: number;
} {
  return {
    x: transform.widthMm / 2,
    y: -ROTATE_HANDLE_OFFSET_MM,
  };
}

export function deleteHandleCenter(transform: PrintTransform): {
  x: number;
  y: number;
} {
  return {
    x: transform.widthMm / 2 + DELETE_HANDLE_GAP_MM,
    y: -ROTATE_HANDLE_OFFSET_MM,
  };
}

export function hitTestRotateHandle(
  localX: number,
  localY: number,
  transform: PrintTransform,
): boolean {
  const { x, y } = pieceLocalToLayerSpace(localX, localY, transform);
  const h = rotateHandleCenter(transform);
  return Math.hypot(x - h.x, y - h.y) <= HANDLE_HIT_MM;
}

export function hitTestDeleteHandle(
  localX: number,
  localY: number,
  transform: PrintTransform,
): boolean {
  const { x, y } = pieceLocalToLayerSpace(localX, localY, transform);
  const h = deleteHandleCenter(transform);
  return Math.hypot(x - h.x, y - h.y) <= HANDLE_HIT_MM;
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

/** Absolute pointer angle (deg) around the layer centre in piece-local space. */
export function angleDegAroundLayerCenter(
  localX: number,
  localY: number,
  transform: PrintTransform,
): number {
  const cx = transform.xMm + transform.widthMm / 2;
  const cy = transform.yMm + transform.heightMm / 2;
  return (Math.atan2(localY - cy, localX - cx) * 180) / Math.PI;
}

