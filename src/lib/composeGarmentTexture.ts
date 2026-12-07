import { adjustFabricColor } from "@/lib/fabricColor";
import {
  sampleFabricGradientRgb,
  sortGradientStops,
  type FabricGradient,
} from "@/lib/fabricGradient";
import { getFabricWashEffect } from "@/lib/fabricWash";
import type { PrintLayer } from "@/lib/designDocument";
import { visibleLayersFor3d } from "@/lib/designDocument";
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
  washPrintsToo: boolean;
  layers: PrintLayer[];
  modelId: string;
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
  const brightness = input.fabricBrightness * wash.brightnessMul;
  const contrast = input.fabricContrast * wash.contrastMul;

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

  if (input.wash !== "None" && strength > 0) {
    applyWashNoise(ctx, size, input.washSpotSize, strength);
  }
}

function applyWashNoise(
  ctx: CanvasRenderingContext2D,
  size: number,
  spotSize: number,
  strength: number,
) {
  const cell = Math.max(4, Math.round((spotSize / 100) * 48));
  const image = ctx.getImageData(0, 0, size, size);
  const d = image.data;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const n = hash2d(x / cell, y / cell);
      const delta = (n - 0.5) * strength * 42;
      for (let py = 0; py < cell && y + py < size; py++) {
        for (let px = 0; px < cell && x + px < size; px++) {
          const i = ((y + py) * size + (x + px)) * 4;
          d[i] = clamp(d[i] + delta);
          d[i + 1] = clamp(d[i + 1] + delta);
          d[i + 2] = clamp(d[i + 2] + delta);
        }
      }
    }
  }
  ctx.putImageData(image, 0, 0);
}

function clamp(v: number) {
  return Math.max(0, Math.min(255, v));
}

function hash2d(x: number, y: number) {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

async function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function drawLayer(
  ctx: CanvasRenderingContext2D,
  layer: PrintLayer,
  modelId: string,
  size: number,
) {
  const rect = uvRectForLayer(layer.pieceId, layer.transform, modelId);
  if (!rect) return;

  const x = rect.u0 * size;
  const y = rect.v0 * size;
  const w = (rect.u1 - rect.u0) * size;
  const h = (rect.v1 - rect.v0) * size;
  const { rotationDeg, opacity } = layer.transform;

  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  ctx.translate(-w / 2, -h / 2);

  if (layer.type === "image") {
    const img = await loadImage(layer.src);
    if (img) {
      ctx.drawImage(img, 0, 0, w, h);
    }
  } else if (layer.type === "text") {
    ctx.fillStyle = layer.fill;
    const fontSize = Math.max(12, (layer.fontSize / 300) * w);
    ctx.font = `${layer.fontWeight} ${fontSize}px ${layer.fontFamily}`;
    ctx.textAlign = layer.align;
    ctx.textBaseline = "middle";
    const tx =
      layer.align === "left" ? 4 : layer.align === "right" ? w - 4 : w / 2;
    ctx.fillText(layer.text, tx, h / 2, w - 8);
  } else if (layer.type === "shape") {
    if (layer.shapeKind === "rect") {
      ctx.fillStyle = layer.fill;
      ctx.fillRect(0, 0, w, h);
    } else if (layer.shapeKind === "circle") {
      ctx.fillStyle = layer.fill;
      ctx.beginPath();
      ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (layer.shapeKind === "line") {
      ctx.strokeStyle = layer.stroke;
      ctx.lineWidth = layer.strokeWidth;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export async function composeGarmentTexture(
  input: ComposeTextureInput,
): Promise<CanvasImageSource | null> {
  if (typeof document === "undefined") {
    return null;
  }

  const canvas = getCanvas();
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  fillFabricBase(ctx, input);

  const printLayers = visibleLayersFor3d(input.layers, "outside");
  for (const layer of printLayers) {
    await drawLayer(ctx, layer, input.modelId, TEXTURE_SIZE);
  }

  if (input.washPrintsToo && input.wash !== "None" && input.washStrength > 0) {
    ctx.globalAlpha = 0.35 * (input.washStrength / 100);
    applyWashNoise(ctx, TEXTURE_SIZE, input.washSpotSize, 0.6);
    ctx.globalAlpha = 1;
  }

  return canvas as CanvasImageSource;
}

export const GARMENT_TEXTURE_SIZE = TEXTURE_SIZE;