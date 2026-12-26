import { drawImageFrame } from "./printImageFrame";
import { adjustFabricColor } from "@/lib/fabricColor";
import {
  sampleFabricGradientRgb,
  sortGradientStops,
  type FabricGradient,
} from "@/lib/fabricGradient";
import { drawWashMap, getFabricWashEffect } from "@/lib/fabricWash";
import { drawStitchOverlay } from "@/lib/stitchPresets";
import type { PrintLayer } from "@/lib/designDocument";
import { visibleLayersFor3d } from "@/lib/designDocument";
import {
  bakeSleeveLayersOnFabricMap,
  type SleeveUvMasks,
} from "@/lib/sleeveUvPrint";
import { uvRectForLayer } from "@/lib/printUvCalibration";

const TEXTURE_SIZE = 2048;

export type ComposeTextureInput = {
  fabricColor: string;
  colorMode: "solid" | "gradient";
  fabricGradient: FabricGradient;
  fabricBrightness: number;
  fabricContrast: number;
  wash: string;
  washStrength: number;
  washSpotSize: number;
  washPrintsToo?: boolean;
  stitchType?: string;
  threadColor?: string;
  stitchIntensity?: number;
  layers?: PrintLayer[];
  modelId?: string;
  patternSide?: "outside" | "inside";
  /** UV-bake prints into the fabric map (off by default — this GLB has overlapping UVs). */
  bakePrints?: boolean;
  /** Bake sleeve-left / sleeve-right into material.map (UV-space; follows fabric lighting). */
  bakeSleevePrints?: boolean;
  sleeveUvMasks?: SleeveUvMasks;
};

let sharedCanvas: HTMLCanvasElement | null = null;

function getCanvas(): HTMLCanvasElement {
  if (sharedCanvas) return sharedCanvas;
  const c = document.createElement("canvas");
  c.width = TEXTURE_SIZE;
  c.height = TEXTURE_SIZE;
  sharedCanvas = c;
  return sharedCanvas;
}

function fillFabricBase(
  ctx: CanvasRenderingContext2D,
  input: ComposeTextureInput,
) {
  const size = TEXTURE_SIZE;
  const wash = getFabricWashEffect(input.wash);
  const strength = Math.max(0, Math.min(1, input.washStrength / 100));
  const brightness =
    input.fabricBrightness * (1 + (wash.brightnessMul - 1) * strength);
  const contrast =
    input.fabricContrast * (1 + (wash.contrastMul - 1) * strength);

  if (input.colorMode === "gradient") {
    const stops = sortGradientStops(input.fabricGradient.stops);
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    for (const stop of stops) {
      const rgb = sampleFabricGradientRgb(
        input.fabricGradient,
        stop.position,
        brightness,
        contrast,
      );
      grad.addColorStop(
        stop.position,
        `rgba(${Math.round(rgb.r * 255)}, ${Math.round(rgb.g * 255)}, ${Math.round(rgb.b * 255)}, ${stop.opacity ?? 1})`,
      );
    }
    ctx.fillStyle = grad;
  } else {
    const hex = adjustFabricColor(input.fabricColor, brightness, contrast);
    ctx.fillStyle = hex;
  }
  ctx.fillRect(0, 0, size, size);

  drawWashMap(ctx, size, input.wash, input.washStrength, input.washSpotSize);

  if (input.stitchType && input.stitchType !== "None") {
    drawStitchOverlay(
      ctx,
      size,
      input.stitchType,
      input.threadColor ?? "#E0E0E0",
      input.stitchIntensity ?? 0.85,
    );
  }
}

async function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);

    const trimmed = src.trim();
    if (
      trimmed.startsWith("<svg") ||
      trimmed.startsWith("<?xml") ||
      (trimmed.includes("<svg") &&
        !trimmed.startsWith("data:") &&
        !trimmed.startsWith("http") &&
        !trimmed.startsWith("blob:"))
    ) {
      const blob = new Blob([trimmed], { type: "image/svg+xml" });
      const url = URL.createObjectURL(blob);
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
      return;
    }
    img.src = src;
  });
}

async function drawLayer(
  ctx: CanvasRenderingContext2D,
  layer: PrintLayer,
  modelId: string,
  size: number,
  side: "outside" | "inside",
) {
  const rect = uvRectForLayer(layer.pieceId, layer.transform, modelId, {
    side,
  });
  if (!rect) return;

  const x = rect.u0 * size;
  const y = rect.v0 * size;
  const w = Math.max(1, (rect.u1 - rect.u0) * size);
  const h = Math.max(1, (rect.v1 - rect.v0) * size);
  const { rotationDeg, opacity } = layer.transform;

  ctx.save();
  ctx.beginPath();
  ctx.rect(
    rect.clip.u0 * size,
    rect.clip.v0 * size,
    (rect.clip.u1 - rect.clip.u0) * size,
    (rect.clip.v1 - rect.clip.v0) * size,
  );
  ctx.clip();
  ctx.globalAlpha = opacity;
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  ctx.translate(-w / 2, -h / 2);

  if (layer.type === "image") {
    const img = await loadImage(layer.src);
    if (img) {
      ctx.translate(layer.mirrored ? w : 0, layer.flippedVertical ? h : 0);
      ctx.scale(layer.mirrored ? -1 : 1, layer.flippedVertical ? -1 : 1);
      drawImageFrame(ctx, layer, img, w, h);
    }
  } else if (layer.type === "text") {
    const textWidth = w / (layer.widthScale ?? 1);
    if (layer.mirrored) ctx.translate(w, 0);
    ctx.scale((layer.mirrored ? -1 : 1) * (layer.widthScale ?? 1), 1);
    ctx.fillStyle = layer.fill;
    const style = layer.italic ? "italic " : "";
    const lines = (layer.uppercase ? layer.text.toUpperCase() : layer.text).split(/\n/);
    const lh = Math.max(1.2, layer.lineHeight ?? 1.2);
    const innerW = Math.max(1, textWidth - 8);
    const innerH = Math.max(1, h - 8);
    let fontSize =
      (layer.fontSize * 0.35 * h) / Math.max(1, layer.transform.heightMm);
    ctx.font = `${style}${layer.fontWeight} ${fontSize}px ${layer.fontFamily}, sans-serif`;
    const widest = Math.max(1, ...lines.map((l) => ctx.measureText(l).width));
    const scale = Math.min(1, innerW / widest, innerH / (fontSize * lh * lines.length));
    fontSize = Math.max(4, fontSize * scale);
    ctx.font = `${style}${layer.fontWeight} ${fontSize}px ${layer.fontFamily}, sans-serif`;
    const blockW = widest * scale;
    ctx.textAlign = layer.align;
    ctx.textBaseline = "middle";
    const tx =
      layer.align === "left"
        ? (textWidth - blockW) / 2
        : layer.align === "right"
          ? (textWidth + blockW) / 2
          : textWidth / 2;
    const lineHeight = fontSize * lh;
    const blockH = lineHeight * lines.length;
    let ty = h / 2 - blockH / 2 + lineHeight / 2;
    for (const line of lines) {
      ctx.fillText(line, tx, ty);
      ty += lineHeight;
    }
  } else if (layer.type === "shape") {
    if (layer.shapeKind === "rect") {
      if (layer.fill && layer.fill !== "transparent") {
        ctx.fillStyle = layer.fill;
        ctx.fillRect(0, 0, w, h);
      }
      if (layer.stroke && layer.strokeWidth > 0) {
        ctx.strokeStyle = layer.stroke;
        ctx.lineWidth = Math.max(1, layer.strokeWidth * (w / 120));
        ctx.strokeRect(0, 0, w, h);
      }
    } else if (layer.shapeKind === "circle") {
      ctx.beginPath();
      ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      if (layer.fill && layer.fill !== "transparent") {
        ctx.fillStyle = layer.fill;
        ctx.fill();
      }
      if (layer.stroke && layer.strokeWidth > 0) {
        ctx.strokeStyle = layer.stroke;
        ctx.lineWidth = Math.max(1, layer.strokeWidth * (w / 120));
        ctx.stroke();
      }
    } else if (layer.shapeKind === "line") {
      ctx.strokeStyle = layer.stroke;
      ctx.lineWidth = Math.max(1, layer.strokeWidth * (w / 120));
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Composites fabric + wash + stitch + print layers into a UV canvas.
 * Applied as material.map so folds/lighting shade the artwork.
 */
export async function composeGarmentTexture(
  input: ComposeTextureInput,
): Promise<HTMLCanvasElement | null> {
  if (typeof document === "undefined") return null;

  const canvas = getCanvas();
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  fillFabricBase(ctx, input);

  // Optional UV print bake. This mesh has overlapping front/back UVs, so
  // surface Decals are the primary print path; UV bake is a visibility fallback
  // when `bakePrints` is explicitly enabled.
  if (input.bakeSleevePrints && input.layers?.length) {
    const modelId = input.modelId ?? "default";
    const side = input.patternSide ?? "outside";
    await bakeSleeveLayersOnFabricMap(
      ctx,
      input.layers,
      modelId,
      TEXTURE_SIZE,
      side,
      input.sleeveUvMasks,
    );
  }

  if (input.bakePrints && input.layers?.length) {
    const modelId = input.modelId ?? "default";
    const side = input.patternSide ?? "outside";
    const printLayers = visibleLayersFor3d(input.layers, side);
    for (const layer of printLayers) {
      await drawLayer(ctx, layer, modelId, TEXTURE_SIZE, side);
    }
    if (
      input.washPrintsToo &&
      input.wash !== "None" &&
      input.washStrength > 0 &&
      printLayers.length > 0
    ) {
      ctx.save();
      ctx.globalAlpha = 0.25 * (input.washStrength / 100);
      drawWashMap(ctx, TEXTURE_SIZE, input.wash, 40, input.washSpotSize);
      ctx.restore();
    }
  }

  return canvas;
}

export const GARMENT_TEXTURE_SIZE = TEXTURE_SIZE;
