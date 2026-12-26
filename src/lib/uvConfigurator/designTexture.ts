import * as THREE from "three";
import type { PatternPieceId } from "@/lib/designDocument";
import { adjustFabricColor } from "@/lib/fabricColor";
import type { FabricGradient } from "@/lib/fabricGradient";
import { sortGradientStops, gradientForPiece, gradientStopRgba } from "@/lib/fabricGradient";
import {
  GRADIENT_PIECE_IDS,
  PIECE_COLOR_IDS,
  type PieceColors,
} from "@/lib/pieceColors";
import { getTextLayerSvgLayout } from "@/lib/textLayerSvgShared";
import { MM_PER_CM, PATTERN_PIECES } from "@/components/editor/sewing-pattern/patternData";
import { buildPiecePath } from "@/components/editor/sewing-pattern/patternShapes";
import { pieceUvWindowForGarment } from "./pieceUvWindowsFromSvg";
import type { UvDecal } from "./types";
import { rasterizeSvgBlobToCanvas } from "./svgCustomize";

/**
 * TEMP diagnostic: paint each piece UV window a solid color on the 3D
 * texture so we can verify panel bounds. Set false before shipping.
 */
export const DEBUG_UV_PANEL_COLORS = false;

const DEBUG_PANEL_COLORS: Record<PatternPieceId, string> = {
  front: "#00e5ff",
  back: "#ff2bd6",
  "sleeve-left": "#39ff14",
  "sleeve-right": "#ff8c00",
  "neck-rib": "#ffe600",
};

const DEBUG_PANEL_ORDER: PatternPieceId[] = [
  "front",
  "back",
  "sleeve-left",
  "sleeve-right",
  "neck-rib",
];

function paintDebugUvPanels(ctx: CanvasRenderingContext2D, texSize: number) {
  // Dark base so unmapped atlas stays obvious.
  ctx.fillStyle = "#1a1a1a";
  ctx.fillRect(0, 0, texSize, texSize);

  for (const pieceId of DEBUG_PANEL_ORDER) {
    const win = pieceUvWindowForGarment(pieceId);
    if (!win) continue;
    ctx.fillStyle = DEBUG_PANEL_COLORS[pieceId];
    ctx.globalAlpha = 0.92;
    ctx.fillRect(
      win.u0 * texSize,
      win.v0 * texSize,
      (win.u1 - win.u0) * texSize,
      (win.v1 - win.v0) * texSize,
    );
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = Math.max(2, texSize * 0.0015);
    ctx.strokeRect(
      win.u0 * texSize,
      win.v0 * texSize,
      (win.u1 - win.u0) * texSize,
      (win.v1 - win.v0) * texSize,
    );
  }
  ctx.globalAlpha = 1;
}

/**
 * Paint each UV panel with its piece colour (same UV→canvas mapping as the
 * debug overlay). Avoids the SVG Y-flip path which mis-placed panel fills.
 */
export function paintPieceSolidColors(
  ctx: CanvasRenderingContext2D,
  texSize: number,
  pieceColors: PieceColors,
  brightness = 1,
  contrast = 1,
) {
  for (const pieceId of PIECE_COLOR_IDS) {
    const win = pieceUvWindowForGarment(pieceId);
    if (!win) continue;
    ctx.fillStyle = adjustFabricColor(
      pieceColors[pieceId],
      brightness,
      contrast,
    );
    // Pad the fabric under the sleeve seams for bilinear and mip sampling.
    // Artwork still clips to the original printable window.
    const bleed = pieceId === "sleeve-left" || pieceId === "sleeve-right" ? 0.002 : 0;
    ctx.fillRect(
      (win.u0 - bleed) * texSize,
      (win.v0 - bleed) * texSize,
      (win.u1 - win.u0 + 2 * bleed) * texSize,
      (win.v1 - win.v0 + 2 * bleed) * texSize,
    );
  }
}

/**
 * Gradient on front/back only; sleeves + neck stay solid from `pieceColors`.
 */
export function paintPieceGradientColors(
  ctx: CanvasRenderingContext2D,
  texSize: number,
  fabricGradient: FabricGradient,
  pieceColors: PieceColors,
  brightness = 1,
  contrast = 1,
) {
  paintPieceSolidColors(ctx, texSize, pieceColors, brightness, contrast);
  for (const pieceId of GRADIENT_PIECE_IDS) {
    const gradient = gradientForPiece(fabricGradient, pieceId);
    const win = pieceUvWindowForGarment(pieceId);
    if (!win || !gradient) continue;
    const x = win.u0 * texSize, y = win.v0 * texSize;
    const w = (win.u1 - win.u0) * texSize, h = (win.v1 - win.v0) * texSize;
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    for (const stop of sortGradientStops(gradient.stops)) {
      grad.addColorStop(Math.max(0, Math.min(1, stop.position)), gradientStopRgba(stop, brightness, contrast));
    }
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
  }
}

const imageCache = new Map<string, Promise<HTMLImageElement | null>>();

function loadImage(src: string): Promise<HTMLImageElement | null> {
  const cached = imageCache.get(src);
  if (cached) return cached;
  const pending = new Promise<HTMLImageElement | null>((resolve) => {
    if (typeof document === "undefined") {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
  imageCache.set(src, pending);
  return pending;
}

const logoStampCache = new Map<string, Promise<HTMLCanvasElement | null>>();

function logoStampKey(src: string, targetW: number, targetH: number) {
  return `${src.length}:${src.slice(0, 48)}:${Math.round(targetW)}x${Math.round(targetH)}`;
}

async function rasterizeLogoHighRes(
  src: string,
  targetW: number,
  targetH: number,
): Promise<HTMLCanvasElement | null> {
  const key = logoStampKey(src, targetW, targetH);
  const cached = logoStampCache.get(key);
  if (cached) return cached;

  const pending = (async () => {
    const img = await loadImage(src);
    if (!img) return null;
    const w = Math.max(2048, img.naturalWidth);
    const h = Math.max(2048, Math.round((img.naturalHeight / img.naturalWidth) * w));
    const hi = document.createElement("canvas");
    hi.width = w;
    hi.height = h;
    const hctx = hi.getContext("2d");
    if (!hctx) return null;
    hctx.drawImage(img, 0, 0, w, h);

    const out = document.createElement("canvas");
    out.width = Math.max(2, Math.round(targetW));
    out.height = Math.max(2, Math.round(targetH));
    const ctx = out.getContext("2d");
    if (!ctx) return null;
    let srcCanvas: HTMLCanvasElement = hi;
    while (srcCanvas.width > out.width * 2 && srcCanvas.width > 4) {
      const next = document.createElement("canvas");
      next.width = Math.floor(srcCanvas.width / 2);
      next.height = Math.floor(srcCanvas.height / 2);
      const nctx = next.getContext("2d");
      if (!nctx) break;
      nctx.imageSmoothingEnabled = true;
      nctx.imageSmoothingQuality = "high";
      nctx.drawImage(srcCanvas, 0, 0, next.width, next.height);
      srcCanvas = next;
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(srcCanvas, 0, 0, out.width, out.height);
    return out;
  })();

  logoStampCache.set(key, pending);
  return pending;
}

export type CompositeFabricOpts = {
  pieceColors?: PieceColors | null;
  colorMode?: "solid" | "gradient";
  fabricGradient?: FabricGradient | null;
  fabricBrightness?: number;
  fabricContrast?: number;
};

/** Content-only key — position/rotation excluded so moves reuse the stamp. */
export function decalStampContentKey(decal: UvDecal, texSize: number): string {
  const { layer } = decal;
  const content = layer.type === "text"
    ? [layer.text, layer.fill, layer.fontSize, layer.fontFamily, layer.fontWeight,
       layer.lineHeight, layer.letterSpacing, layer.align, layer.uppercase, layer.italic]
    : layer.type === "image" ? [layer.src] : [];
  return JSON.stringify([decal.id, decal.type, texSize, decal.w, decal.h,
    layer.transform.widthMm, layer.transform.heightMm, ...content]);
}

/**
 * Rasterize a decal into an unrotated stamp canvas (centred content).
 * Callers apply UV position + rotation when blitting.
 */
export async function rasterizeDecalStamp(
  decal: UvDecal,
  texSize: number,
): Promise<HTMLCanvasElement | null> {
  if (typeof document === "undefined") return null;

  const { layer } = decal;
  if (layer.type === "text") {
    const { widthMm, heightMm } = layer.transform;
    const layout = getTextLayerSvgLayout(layer, widthMm, heightMm, layer.id);
    const stamp = document.createElement("canvas");
    // Supersample small text before rotating it into the atlas.
    const density = Math.min(4, texSize / Math.max(widthMm, heightMm));
    stamp.width = Math.max(2, Math.ceil(widthMm * density));
    stamp.height = Math.max(2, Math.ceil(heightMm * density));
    const ctx = stamp.getContext("2d");
    if (!ctx) return null;

    // Draw in pattern millimetres. Use the SVG's fitted font, baseline and
    // alignment, including for small type and rotated multiline artwork.
    ctx.scale(stamp.width / widthMm, stamp.height / heightMm);
    ctx.font = `${layer.italic ? "italic " : ""}${layer.fontWeight} ${layout.fontMm}px ${layer.fontFamily}`;
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = layout.anchor === "middle" ? "center" : layout.anchor;
    if (layer.letterSpacing) ctx.letterSpacing = `${layer.letterSpacing}px`;
    ctx.fillStyle = layer.fill;
    layout.lines.forEach((line, i) => {
      ctx.fillText(line, layout.x, layout.firstBaselineY + i * layout.lineHeight);
    });
    return stamp;
  }

  if (layer.type === "image") {
    const img = await loadImage(layer.src);
    if (!img) return null;
    const { widthMm, heightMm } = layer.transform;
    const boxW = Math.max(2, Math.ceil((decal.w ?? decal.h) * texSize));
    const boxH = Math.max(2, Math.ceil(decal.h * texSize));
    const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
    const fittedWidth = Math.min(widthMm, heightMm * aspect);
    const drawW = fittedWidth * boxW / widthMm;
    const drawH = fittedWidth / aspect * boxH / heightMm;
    const logo = await rasterizeLogoHighRes(layer.src, drawW, drawH);
    const stamp = document.createElement("canvas");
    stamp.width = Math.max(2, Math.round(boxW));
    stamp.height = Math.max(2, Math.round(boxH));
    const ctx = stamp.getContext("2d");
    if (!ctx) return null;
    const dx = (stamp.width - drawW) / 2;
    const dy = (stamp.height - drawH) / 2;
    if (logo) ctx.drawImage(logo, dx, dy, drawW, drawH);
    else ctx.drawImage(img, dx, dy, drawW, drawH);
    return stamp;
  }

  return null;
}

const pieceOutlines = new Map<PatternPieceId, Path2D>();

function patternOutline(pieceId: PatternPieceId) {
  const cached = pieceOutlines.get(pieceId);
  if (cached) return cached;
  const piece = PATTERN_PIECES.find(p => p.id === pieceId)!;
  const outline = new Path2D(buildPiecePath(piece, 0, 0, piece.widthCm * MM_PER_CM, piece.heightCm * MM_PER_CM));
  pieceOutlines.set(pieceId, outline);
  return outline;
}

/** Blit a pre-rasterized stamp with the decal's live UV pose + clip. */
export function blitDecalStamp(
  ctx: CanvasRenderingContext2D,
  decal: UvDecal,
  stamp: HTMLCanvasElement,
  texSize: number,
) {
  const cx = decal.u * texSize;
  const cy = decal.v * texSize;
  ctx.save();
  if (decal.clip) {
    const { u0, v0, u1, v1 } = decal.clip;
    ctx.beginPath();
    ctx.rect(
      u0 * texSize,
      v0 * texSize,
      (u1 - u0) * texSize,
      (v1 - v0) * texSize,
    );
    ctx.clip();
  }
  ctx.translate(cx, cy);
  ctx.scale(decal.scaleU ?? 1, decal.scaleV ?? 1);
  // Clip in the piece's coordinate system before rotating the artwork.
  // The collar repeats at the atlas seam, so each copy carries its own cut.
  const { xMm, yMm, widthMm, heightMm, opacity } = decal.layer.transform;
  ctx.rotate(decal.sheetRotation);
  const pxPerMm = decal.h * texSize / heightMm;
  ctx.scale(pxPerMm, pxPerMm);
  const centerX = xMm + widthMm / 2;
  const centerY = yMm + heightMm / 2;
  ctx.translate(-centerX, -centerY);
  ctx.clip(patternOutline(decal.layer.pieceId));
  ctx.translate(centerX, centerY);
  ctx.rotate(decal.rot - decal.sheetRotation);
  ctx.globalAlpha *= opacity;
  if (decal.mirrored) ctx.scale(-1, 1);
  ctx.drawImage(stamp, -widthMm / 2, -heightMm / 2, widthMm, heightMm);
  ctx.restore();
}

export async function buildFabricBaseCanvas(
  texSize: number,
  svgBlobUrl: string | null,
  baseFabricColor?: string | null,
  fabricOpts?: CompositeFabricOpts | null,
): Promise<HTMLCanvasElement | null> {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = texSize;
  canvas.height = texSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  if (DEBUG_UV_PANEL_COLORS) {
    paintDebugUvPanels(ctx, texSize);
    return canvas;
  }

  const brightness = fabricOpts?.fabricBrightness ?? 1;
  const contrast = fabricOpts?.fabricContrast ?? 1;
  const pieceColors = fabricOpts?.pieceColors;
  const colorMode = fabricOpts?.colorMode ?? "solid";

  if (baseFabricColor) {
    ctx.fillStyle = baseFabricColor;
    ctx.fillRect(0, 0, texSize, texSize);
  } else if (!svgBlobUrl && !pieceColors) {
    ctx.fillStyle = "#f0f0f0";
    ctx.fillRect(0, 0, texSize, texSize);
  }

  if (pieceColors && colorMode === "solid") {
    if (!baseFabricColor) {
      ctx.fillStyle = adjustFabricColor(
        pieceColors.front,
        brightness,
        contrast,
      );
      ctx.fillRect(0, 0, texSize, texSize);
    }
    paintPieceSolidColors(ctx, texSize, pieceColors, brightness, contrast);
  } else if (
    pieceColors &&
    colorMode === "gradient" &&
    fabricOpts?.fabricGradient
  ) {
    if (!baseFabricColor) {
      ctx.fillStyle = adjustFabricColor(
        pieceColors.front,
        brightness,
        contrast,
      );
      ctx.fillRect(0, 0, texSize, texSize);
    }
    paintPieceGradientColors(
      ctx,
      texSize,
      fabricOpts.fabricGradient,
      pieceColors,
      brightness,
      contrast,
    );
  } else if (svgBlobUrl) {
    const base = await rasterizeSvgBlobToCanvas(svgBlobUrl, texSize);
    if (base) ctx.drawImage(base, 0, 0);
    else if (!baseFabricColor) {
      ctx.fillStyle = "#f0f0f0";
      ctx.fillRect(0, 0, texSize, texSize);
    }
  }

  return canvas;
}

export type TextureDirtyRect = { x: number; y: number; w: number; h: number };

function stampFootprint(
  decal: UvDecal,
  texSize: number,
): TextureDirtyRect {
  const cx = decal.u * texSize;
  const cy = decal.v * texSize;
  const hw = (decal.w ?? decal.h) * texSize / 2;
  const hh = decal.h * texSize / 2;
  const c = Math.cos(decal.rot);
  const s = Math.sin(decal.rot);
  const corners: [number, number][] = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of corners) {
    const rx = cx + (x * c - y * s) * (decal.scaleU ?? 1);
    const ry = cy + (x * s + y * c) * (decal.scaleV ?? 1);
    minX = Math.min(minX, rx);
    minY = Math.min(minY, ry);
    maxX = Math.max(maxX, rx);
    maxY = Math.max(maxY, ry);
  }
  const pad = 3;
  const x = Math.max(0, Math.floor(minX) - pad);
  const y = Math.max(0, Math.floor(minY) - pad);
  const r = Math.min(texSize, Math.ceil(maxX) + pad);
  const b = Math.min(texSize, Math.ceil(maxY) + pad);
  return { x, y, w: Math.max(1, r - x), h: Math.max(1, b - y) };
}

function rectsOverlap(a: TextureDirtyRect, b: TextureDirtyRect) {
  return !(
    a.x + a.w <= b.x ||
    b.x + b.w <= a.x ||
    a.y + a.h <= b.y ||
    b.y + b.h <= a.y
  );
}

function unionRect(a: TextureDirtyRect, b: TextureDirtyRect): TextureDirtyRect {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  const r = Math.max(a.x + a.w, b.x + b.w);
  const btm = Math.max(a.y + a.h, b.y + b.h);
  return { x, y, w: r - x, h: btm - y };
}

function mergeDirtyRects(rects: TextureDirtyRect[]): TextureDirtyRect[] {
  const out = [...rects];
  let merged = true;
  while (merged) {
    merged = false;
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        if (!rectsOverlap(out[i], out[j])) continue;
        out[i] = unionRect(out[i], out[j]);
        out.splice(j, 1);
        merged = true;
        break;
      }
      if (merged) break;
    }
  }
  return out;
}

function blitDecalsInRects(
  ctx: CanvasRenderingContext2D,
  decals: UvDecal[],
  stamps: Map<string, HTMLCanvasElement>,
  texSize: number,
  dirty: TextureDirtyRect[] | null,
) {
  for (const decal of decals) {
    const key = decalStampContentKey(decal, texSize);
    const stamp = stamps.get(key);
    if (!stamp) continue;
    if (dirty) {
      const fp = stampFootprint(decal, texSize);
      if (!dirty.some((r) => rectsOverlap(r, fp))) continue;
    }
    blitDecalStamp(ctx, decal, stamp, texSize);
  }
}

/**
 * Fast live paint: copy cached fabric base, blit cached decal stamps.
 * When `prevFootprints` is provided, only dirty regions are restored/redrawn
 * so a 4k atlas stays cheap while dragging.
 */
export function paintDesignTextureFast(
  target: HTMLCanvasElement,
  fabricBase: HTMLCanvasElement,
  decals: UvDecal[],
  stamps: Map<string, HTMLCanvasElement>,
  texSize: number,
  prevFootprints?: Map<string, TextureDirtyRect>,
): { dirty: TextureDirtyRect[] | null; footprints: Map<string, TextureDirtyRect> } {
  const ctx = target.getContext("2d");
  const footprints = new Map<string, TextureDirtyRect>();
  if (!ctx) return { dirty: null, footprints };

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;

  const nextRects: TextureDirtyRect[] = [];
  for (const decal of decals) {
    const key = decalStampContentKey(decal, texSize);
    const stamp = stamps.get(key);
    if (!stamp) continue;
    const fp = stampFootprint(decal, texSize);
    footprints.set(decal.id, fp);
    nextRects.push(fp);
  }

  const canDirty =
    prevFootprints != null &&
    prevFootprints.size > 0 &&
    footprints.size === prevFootprints.size;

  let dirty: TextureDirtyRect[] | null = null;
  if (canDirty) {
    const raw: TextureDirtyRect[] = [...nextRects];
    for (const fp of prevFootprints.values()) raw.push(fp);
    dirty = mergeDirtyRects(raw);
    const dirtyArea = dirty.reduce((sum, r) => sum + r.w * r.h, 0);
    if (dirtyArea > texSize * texSize * 0.35) dirty = null;
  }

  if (!dirty) {
    ctx.globalCompositeOperation = "copy";
    ctx.drawImage(fabricBase, 0, 0, texSize, texSize);
    ctx.globalCompositeOperation = "source-over";
    blitDecalsInRects(ctx, decals, stamps, texSize, null);
    return { dirty: null, footprints };
  }

  ctx.globalCompositeOperation = "source-over";
  for (const r of dirty) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();
    ctx.drawImage(fabricBase, r.x, r.y, r.w, r.h, r.x, r.y, r.w, r.h);
    blitDecalsInRects(ctx, decals, stamps, texSize, [r]);
    ctx.restore();
  }
  return { dirty, footprints };
}

export async function compositeDesignTexture(
  texSize: number,
  svgBlobUrl: string | null,
  decals: UvDecal[],
  baseCanvas?: HTMLCanvasElement | null,
  baseFabricColor?: string | null,
  fabricOpts?: CompositeFabricOpts | null,
): Promise<HTMLCanvasElement | null> {
  if (typeof document === "undefined") return null;
  const fabric =
    baseCanvas &&
    baseCanvas.width === texSize &&
    baseCanvas.height === texSize
      ? baseCanvas
      : await buildFabricBaseCanvas(
          texSize,
          svgBlobUrl,
          baseFabricColor,
          fabricOpts,
        );
  if (!fabric) return null;

  const out = document.createElement("canvas");
  out.width = texSize;
  out.height = texSize;
  const ctx = out.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(fabric, 0, 0);

  for (const decal of decals) {
    const stamp = await rasterizeDecalStamp(decal, texSize);
    if (stamp) blitDecalStamp(ctx, decal, stamp, texSize);
  }
  return out;
}

export function applyDesignTextureToMesh(
  mesh: THREE.Mesh,
  texture: THREE.CanvasTexture,
) {
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  for (const mat of mats) {
    if (!mat || !("map" in mat)) continue;
    const m = mat as THREE.MeshStandardMaterial;
    m.map = texture;
    m.color.set("#ffffff");
    m.needsUpdate = true;
  }
}