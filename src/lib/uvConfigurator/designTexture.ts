import { drawImageFrame } from "@/lib/printImageFrame";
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
import { drawTextLayer } from "@/lib/textLayerSvgShared";
import { HOODIE_ATLAS_SIZE } from "@/components/editor/sewing-pattern/hoodiePattern";
import { HOODIE_PIECES, MM_PER_CM, ALL_PATTERN_PIECES } from "@/components/editor/sewing-pattern/patternData";
import { buildPiecePath } from "@/components/editor/sewing-pattern/patternShapes";
import { pieceUvWindowForGarment } from "./pieceUvWindowsFromSvg";
import type { UvDecal } from "./types";
import { rasterizeSvgBlobToCanvas } from "./svgCustomize";

/**
 * TEMP diagnostic: paint each piece UV window a solid color on the 3D
 * texture so we can verify panel bounds. Set false before shipping.
 */
export const DEBUG_UV_PANEL_COLORS = false;

const DEBUG_PANEL_COLORS: Record<string, string> = {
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

// Use the source string as a Map key, never stringify its entire data URL
// during a pointer move. Duplicates and the three collar copies share a decode.
let nextImageId = 0;
const imageCache = new Map<string, { id: number; image?: Promise<HTMLImageElement | null> }>();

function imageSource(src: string) {
  let source = imageCache.get(src);
  if (!source) {
    source = { id: ++nextImageId };
    imageCache.set(src, source);
  }
  return source;
}

function loadImage(src: string) {
  const source = imageSource(src);
  source.image ??= new Promise<HTMLImageElement | null>(resolve => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
  return source.image;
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
    ? [layer.text, layer.backgroundColor, layer.backgroundOpacity, layer.backgroundPadding, layer.backgroundRadius, layer.backgroundRadiusPercent, layer.outlineColor, layer.outlineWidth, layer.fill, layer.fontSize, layer.fontFamily, layer.fontWeight,
       layer.lineHeight, layer.letterSpacing, layer.align, layer.uppercase, layer.italic]
    : layer.type === "image" ? [imageSource(layer.src).id, layer.naturalSize, layer.backgroundColor, layer.backgroundOpacity, layer.crop, layer.cornerRadius] : [];
  return JSON.stringify([decal.layer.id, decal.type, texSize, decal.w, decal.h,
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
    const stamp = document.createElement("canvas");
    // Supersample small text before rotating it into the atlas.
    const density = Math.min(4, texSize / Math.max(widthMm, heightMm));
    stamp.width = Math.max(2, Math.ceil(widthMm * density));
    stamp.height = Math.max(2, Math.ceil(heightMm * density));
    const ctx = stamp.getContext("2d");
    if (!ctx) return null;

    drawTextLayer(ctx, layer, stamp.width, stamp.height);
    return stamp;
  }

  if (layer.type === "image") {
    // Crop and corner drags produce many different frame sizes. Reuse the
    // decoded source, and keep only the current frame in the decal stamp cache.
    const img = await loadImage(layer.src);
    if (!img) return null;
    const boxW = Math.max(2, Math.ceil((decal.w ?? decal.h) * texSize));
    const boxH = Math.max(2, Math.ceil(decal.h * texSize));
    const stamp = document.createElement("canvas");
    stamp.width = Math.max(2, Math.round(boxW));
    stamp.height = Math.max(2, Math.round(boxH));
    const ctx = stamp.getContext("2d");
    if (!ctx) return null;
    ctx.imageSmoothingQuality = "medium";
    drawImageFrame(ctx, layer, img, stamp.width, stamp.height);
    return stamp;
  }

  return null;
}

const pieceOutlines = new Map<PatternPieceId, Path2D>();

function patternOutline(pieceId: PatternPieceId) {
  const cached = pieceOutlines.get(pieceId);
  if (cached) return cached;
  const piece = ALL_PATTERN_PIECES.find(p => p.id === pieceId)!;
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
  const { layer } = decal;
  const flipY = layer.type === "image" && layer.flippedVertical;
  if (layer.mirrored || flipY) ctx.scale(layer.mirrored ? -1 : 1, flipY ? -1 : 1);
  ctx.drawImage(stamp, -widthMm / 2, -heightMm / 2, widthMm, heightMm);
  ctx.restore();
}

/** Paint the actual GLB islands. The two hood halves have opposite grain directions. */
function paintHoodieAtlas(ctx: CanvasRenderingContext2D, size: number,
  colors: PieceColors, gradient: FabricGradient | null, brightness: number, contrast: number) {
  ctx.save();
  ctx.scale(size / HOODIE_ATLAS_SIZE, size / HOODIE_ATLAS_SIZE);
  for (const piece of HOODIE_PIECES) {
    const { x, y, w, h, turn } = piece.atlas;
    const panel = gradient && gradientForPiece(gradient, piece.id);
    ctx.fillStyle = adjustFabricColor(colors[piece.id], brightness, contrast);
    if (panel) {
      const fill = turn === 90 ? ctx.createLinearGradient(x, y, x + w, y)
        : turn === -90 ? ctx.createLinearGradient(x + w, y, x, y)
        : ctx.createLinearGradient(x, y, x, y + h);
      for (const stop of sortGradientStops(panel.stops)) {
        const t = Math.max(0, Math.min(1, stop.position));
        const color = gradientStopRgba(stop, brightness, contrast);
        if (piece.folded) {
          // The cuff folds at mid-V, with both sleeve seams at the top.
          fill.addColorStop(t / 2, color);
          fill.addColorStop(1 - t / 2, color);
        } else {
          fill.addColorStop(t, color);
        }
      }
      ctx.fillStyle = "white";
      ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
      ctx.fillStyle = fill;
    }
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    // Narrow pocket bindings occupy two spare regions of the source atlas.
    if (piece.id === "pocket") {
      ctx.fillRect(488,555,96,151);
      ctx.fillRect(1168,812,149,51);
    }
  }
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

  if (pieceColors && "hoodie-front" in pieceColors) {
    paintHoodieAtlas(ctx, texSize, pieceColors, colorMode === "gradient" ? fabricOpts?.fabricGradient ?? null : null, brightness, contrast);
    return canvas;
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
  // Repeated collar stamps can be wholly outside the atlas.
  const clip = decal.clip;
  const x = Math.max(0, Math.floor(Math.max(minX, (clip?.u0 ?? 0) * texSize)) - pad);
  const y = Math.max(0, Math.floor(Math.max(minY, (clip?.v0 ?? 0) * texSize)) - pad);
  const r = Math.min(texSize, Math.ceil(Math.min(maxX, (clip?.u1 ?? 1) * texSize)) + pad);
  const b = Math.min(texSize, Math.ceil(Math.min(maxY, (clip?.v1 ?? 1) * texSize)) + pad);
  return { x, y, w: Math.max(0, r - x), h: Math.max(0, b - y) };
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

export type PaintedDecal = {
  rect: TextureDirtyRect;
  stamp: HTMLCanvasElement;
  pose: string;
};

/** Restore previous and current bounds together, then composite in stacking order. */
export function paintDesignTextureFast(
  target: HTMLCanvasElement,
  fabricBase: HTMLCanvasElement,
  decals: UvDecal[],
  stamps: Map<string, HTMLCanvasElement>,
  texSize: number,
  previous?: Map<string, PaintedDecal>,
) {
  const ctx = target.getContext("2d");
  const footprints = new Map<string, PaintedDecal>();
  if (!ctx) return { dirty: null, footprints };

  const changed: TextureDirtyRect[] = [];
  for (const [order, decal] of decals.entries()) {
    const stamp = stamps.get(decal.id);
    if (!stamp) continue;
    const rect = stampFootprint(decal, texSize);
    if (!rect.w || !rect.h) continue;
    const { layer, u, v, rot, scaleU, scaleV, sheetRotation } = decal;
    const pose = JSON.stringify([order, layer.pieceId, u, v, rot, scaleU, scaleV, sheetRotation,
      layer.transform.opacity, layer.mirrored, layer.type === "image" && layer.flippedVertical]);
    footprints.set(decal.id, { rect, stamp, pose });
    const old = previous?.get(decal.id);
    if (old?.stamp === stamp && old.pose === pose) continue;
    if (old) changed.push(old.rect);
    changed.push(rect);
  }
  previous?.forEach(({ rect }, id) => {
    if (!footprints.has(id)) changed.push(rect);
  });

  const dirty = previous ? mergeDirtyRects(changed) : null;
  if (dirty?.length === 0) return { dirty, footprints };

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  if (dirty) {
    ctx.beginPath();
    for (const r of dirty) ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();
  }
  // Copy also replaces transparent pixels. Blending a translucent fabric
  // over the last frame would leave traces of the old print underneath.
  ctx.globalCompositeOperation = "copy";
  ctx.drawImage(fabricBase, 0, 0, texSize, texSize);
  ctx.globalCompositeOperation = "source-over";
  for (const decal of decals) {
    const entry = footprints.get(decal.id);
    if (!entry || (dirty && !dirty.some(r => rectsOverlap(r, entry.rect)))) continue;
    blitDecalStamp(ctx, decal, entry.stamp, texSize);
  }
  ctx.restore();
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