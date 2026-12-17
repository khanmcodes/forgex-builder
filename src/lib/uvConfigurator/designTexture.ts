import * as THREE from "three";
import type { PatternPieceId } from "@/lib/designDocument";
import { adjustFabricColor } from "@/lib/fabricColor";
import type { FabricGradient } from "@/lib/fabricGradient";
import { sortGradientStops } from "@/lib/fabricGradient";
import {
  GRADIENT_PIECE_IDS,
  PIECE_COLOR_IDS,
  SOLID_ACCENT_PIECE_IDS,
  type PieceColors,
} from "@/lib/pieceColors";
import { textFontSizeMm } from "@/lib/textLayerMeasure";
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
    ctx.fillRect(
      win.u0 * texSize,
      win.v0 * texSize,
      (win.u1 - win.u0) * texSize,
      (win.v1 - win.v0) * texSize,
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
  const stops = sortGradientStops(fabricGradient.stops);
  const c0 = adjustFabricColor(
    stops[0]?.color ?? "#ffffff",
    brightness,
    contrast,
  );
  const c1 = adjustFabricColor(
    stops[stops.length - 1]?.color ?? "#ffffff",
    brightness,
    contrast,
  );

  for (const pieceId of GRADIENT_PIECE_IDS) {
    const win = pieceUvWindowForGarment(pieceId);
    if (!win) continue;
    const x = win.u0 * texSize;
    const y = win.v0 * texSize;
    const w = (win.u1 - win.u0) * texSize;
    const h = (win.v1 - win.v0) * texSize;
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, c0);
    grad.addColorStop(1, c1);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
  }

  for (const pieceId of SOLID_ACCENT_PIECE_IDS) {
    const win = pieceUvWindowForGarment(pieceId);
    if (!win) continue;
    ctx.fillStyle = adjustFabricColor(
      pieceColors[pieceId],
      brightness,
      contrast,
    );
    ctx.fillRect(
      win.u0 * texSize,
      win.v0 * texSize,
      (win.u1 - win.u0) * texSize,
      (win.v1 - win.v0) * texSize,
    );
  }
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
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
}

async function rasterizeLogoHighRes(
  src: string,
  targetW: number,
  targetH: number,
): Promise<HTMLCanvasElement | null> {
  const img = await loadImage(src);
  if (!img) return null;
  let w = Math.max(2048, img.naturalWidth);
  let h = Math.max(2048, Math.round((img.naturalHeight / img.naturalWidth) * w));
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
}

function textUvHeight(decal: UvDecal) {
  return Math.max(0.002, decal.textHeightUv ?? decal.h);
}

function layerTextLines(decal: UvDecal): string[] {
  const raw = decal.text ?? "";
  const body = decal.uppercase ? raw.toUpperCase() : raw;
  return body.length ? body.split(/\n/) : [" "];
}

async function drawDecal(
  ctx: CanvasRenderingContext2D,
  decal: UvDecal,
  texSize: number,
) {
  const cx = decal.u * texSize;
  const cy = decal.v * texSize;
  ctx.save();
  // Mask to the piece UV island — overhang keeps full size, just clipped.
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
  ctx.rotate(decal.rot);
  if (decal.mirrored) {
    ctx.scale(-1, 1);
  }

  if (decal.type === "text") {
    const boxHUv = decal.h;
    const boxHPx = boxHUv * texSize;
    const boxWUv = decal.w ?? boxHUv * 2.8;
    const boxWPx = boxWUv * texSize;
    const padPx = Math.max(2, texSize * 0.001);
    const innerW = Math.max(1, boxWPx - padPx * 2);
    const innerH = Math.max(1, boxHPx - padPx * 2);

    let fontPx = Math.max(8, textUvHeight(decal) * texSize);
    const style = decal.italic ? "italic " : "";
    const weight = decal.fontWeight ?? 400;
    const family = decal.font ?? "sans-serif";
    const lh = Math.max(1.2, decal.lineHeight ?? 1.2);
    const lines = layerTextLines(decal);

    const letterMm = decal.letterSpacing ?? 0;
    const fontMm = Math.max(0.5, textFontSizeMm(decal.fontSize ?? 12));
    const applyLetterSpacing = (px: number) => {
      const letterPx = letterMm * (px / fontMm);
      if ("letterSpacing" in ctx) {
        (
          ctx as CanvasRenderingContext2D & { letterSpacing: string }
        ).letterSpacing = `${letterPx}px`;
      }
    };

    ctx.font = `${style}${weight} ${fontPx}px ${family}`;
    applyLetterSpacing(fontPx);
    const widest = Math.max(
      1,
      ...lines.map((line) => ctx.measureText(line).width),
    );
    const scale = Math.min(
      1,
      innerW / widest,
      innerH / (fontPx * lh * lines.length),
    );
    fontPx = Math.max(4, fontPx * scale);
    ctx.font = `${style}${weight} ${fontPx}px ${family}`;
    applyLetterSpacing(fontPx);

    const blockW = Math.max(
      1,
      ...lines.map((line) => ctx.measureText(line).width),
    );
    const lineHeight = fontPx * lh;
    const blockH = lineHeight * lines.length;

    ctx.translate(-boxWPx / 2, -boxHPx / 2);
    if (decal.bgColor) {
      ctx.fillStyle = decal.bgColor;
      ctx.fillRect(0, 0, boxWPx, boxHPx);
    }

    ctx.fillStyle = decal.color ?? "#000000";
    ctx.textBaseline = "middle";
    const align = decal.align ?? "center";
    ctx.textAlign = align;
    const tx =
      align === "left"
        ? (boxWPx - blockW) / 2
        : align === "right"
          ? (boxWPx + blockW) / 2
          : boxWPx / 2;
    let ty = boxHPx / 2 - blockH / 2 + lineHeight / 2;
    for (const line of lines) {
      ctx.fillText(line, tx, ty);
      if (decal.strokeColor) {
        ctx.strokeStyle = decal.strokeColor;
        ctx.lineWidth = Math.max(1, fontPx * 0.04);
        ctx.strokeText(line, tx, ty);
      }
      ty += lineHeight;
    }
  } else if (decal.type === "logo" && decal.src) {
    const img = await loadImage(decal.src);
    if (!img) {
      ctx.restore();
      return;
    }
    // Fit inside the UV layer box (same mm→UV rect as text), not height×aspect.
    const boxW = Math.max(1, (decal.w ?? decal.h) * texSize);
    const boxH = Math.max(1, decal.h * texSize);
    const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
    let drawW = boxW;
    let drawH = boxW / aspect;
    if (drawH > boxH) {
      drawH = boxH;
      drawW = boxH * aspect;
    }
    const logo = await rasterizeLogoHighRes(decal.src, drawW, drawH);
    ctx.translate(-drawW / 2, -drawH / 2);
    if (logo) ctx.drawImage(logo, 0, 0, drawW, drawH);
    else ctx.drawImage(img, 0, 0, drawW, drawH);
  }

  ctx.restore();
}

export type CompositeFabricOpts = {
  pieceColors?: PieceColors | null;
  colorMode?: "solid" | "gradient";
  fabricGradient?: FabricGradient | null;
  fabricBrightness?: number;
  fabricContrast?: number;
};

export async function compositeDesignTexture(
  texSize: number,
  svgBlobUrl: string | null,
  decals: UvDecal[],
  baseCanvas?: HTMLCanvasElement | null,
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
    // Still draw decals on top so placement vs coloured islands is visible.
    const visible = decals.filter((d) => d);
    for (const decal of visible) {
      await drawDecal(ctx, decal, texSize);
    }
    return canvas;
  }

  const brightness = fabricOpts?.fabricBrightness ?? 1;
  const contrast = fabricOpts?.fabricContrast ?? 1;
  const pieceColors = fabricOpts?.pieceColors;
  const colorMode = fabricOpts?.colorMode ?? "solid";

  // Unmapped atlas fill (side seams etc.).
  if (baseFabricColor) {
    ctx.fillStyle = baseFabricColor;
    ctx.fillRect(0, 0, texSize, texSize);
  } else if (!baseCanvas && !svgBlobUrl && !pieceColors) {
    ctx.fillStyle = "#f0f0f0";
    ctx.fillRect(0, 0, texSize, texSize);
  }

  // Direct UV-window paints — reliable per-part colours (SVG path was Y-flipped).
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
  } else if (pieceColors && colorMode === "gradient" && fabricOpts?.fabricGradient) {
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
  } else if (baseCanvas) {
    ctx.drawImage(baseCanvas, 0, 0, texSize, texSize);
  } else if (svgBlobUrl) {
    const base = await rasterizeSvgBlobToCanvas(svgBlobUrl, texSize);
    if (base) ctx.drawImage(base, 0, 0);
    else if (!baseFabricColor) {
      ctx.fillStyle = "#f0f0f0";
      ctx.fillRect(0, 0, texSize, texSize);
    }
  }

  const visible = decals.filter((d) => d);
  for (const decal of visible) {
    await drawDecal(ctx, decal, texSize);
  }
  return canvas;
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