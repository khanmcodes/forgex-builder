import type { PrintLayer } from "@/lib/designDocument";

async function loadImageSource(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);

    // Rasterize SVG cleanly via Blob URL when needed.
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

function canvasSizeForLayer(layer: PrintLayer, maxEdge = 1024) {
  const wMm = Math.max(1, layer.transform.widthMm);
  const hMm = Math.max(1, layer.transform.heightMm);
  const aspect = wMm / hMm;
  if (aspect >= 1) {
    return {
      width: maxEdge,
      height: Math.max(64, Math.round(maxEdge / aspect)),
    };
  }
  return {
    width: Math.max(64, Math.round(maxEdge * aspect)),
    height: maxEdge,
  };
}

/**
 * Rasterizes a print layer onto a transparent canvas for DecalGeometry.
 * Canvas aspect matches the layer box so 3D sizing stays consistent with the SVG.
 */
export async function createLayerDecalTexture(
  layer: PrintLayer,
  maxEdge = 1024,
): Promise<HTMLCanvasElement | null> {
  if (typeof document === "undefined") return null;
  const { width: sizeW, height: sizeH } = canvasSizeForLayer(layer, maxEdge);
  const canvas = document.createElement("canvas");
  canvas.width = sizeW;
  canvas.height = sizeH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.clearRect(0, 0, sizeW, sizeH);

  if (layer.type === "image") {
    const img = await loadImageSource(layer.src);
    if (!img) return null;
    const scale = Math.min(sizeW / img.width, sizeH / img.height);
    const w = img.width * scale;
    const h = img.height * scale;
    ctx.drawImage(img, (sizeW - w) / 2, (sizeH - h) / 2, w, h);
    return canvas;
  }

  if (layer.type === "text") {
    const hMm = Math.max(1, layer.transform.heightMm);
    const padY = (2 / hMm) * sizeH;
    const padX = (3 / Math.max(1, layer.transform.widthMm)) * sizeW;
    const innerH = Math.max(8, sizeH - padY * 2);
    const lh = layer.lineHeight ?? 1.2;
    const raw = layer.uppercase ? layer.text.toUpperCase() : layer.text;
    const lines = raw.split(/\n/);
    // Cap to one line of the box — dividing by lines*lh cancelled line-height
    // by shrinking glyphs as spacing grew.
    const fs = Math.max(
      12,
      Math.min(innerH, (layer.fontSize * 0.35 * sizeH) / hMm),
    );
    const style = layer.italic ? "italic " : "";
    ctx.fillStyle = layer.fill;
    ctx.font = `${style}${layer.fontWeight} ${fs}px ${layer.fontFamily}, sans-serif`;
    ctx.textAlign = layer.align ?? "center";
    ctx.textBaseline = "middle";
    if (layer.letterSpacing) {
      try {
        ctx.letterSpacing = `${layer.letterSpacing}px`;
      } catch {
        /* unsupported */
      }
    }
    if (layer.mirrored) {
      ctx.translate(sizeW, 0);
      ctx.scale(-1, 1);
    }
    const lineHeight = fs * lh;
    const blockH = lineHeight * lines.length;
    let y = sizeH / 2 - blockH / 2 + lineHeight / 2;
    const tx =
      layer.align === "left"
        ? padX
        : layer.align === "right"
          ? sizeW - padX
          : sizeW / 2;
    const maxW = Math.max(8, sizeW - padX * 2);
    for (const line of lines) {
      ctx.fillText(line, tx, y, maxW);
      y += lineHeight;
    }
    return canvas;
  }

  if (layer.type === "shape") {
    const inset = Math.max(2, Math.min(sizeW, sizeH) * 0.02);
    if (layer.shapeKind === "rect") {
      if (layer.fill && layer.fill !== "transparent") {
        ctx.fillStyle = layer.fill;
        ctx.fillRect(inset, inset, sizeW - inset * 2, sizeH - inset * 2);
      }
      if (layer.stroke && layer.strokeWidth > 0) {
        ctx.strokeStyle = layer.stroke;
        ctx.lineWidth = Math.max(2, layer.strokeWidth * (sizeW / 120));
        ctx.strokeRect(inset, inset, sizeW - inset * 2, sizeH - inset * 2);
      }
    } else if (layer.shapeKind === "circle") {
      ctx.beginPath();
      ctx.ellipse(
        sizeW / 2,
        sizeH / 2,
        (sizeW - inset * 2) / 2,
        (sizeH - inset * 2) / 2,
        0,
        0,
        Math.PI * 2,
      );
      if (layer.fill && layer.fill !== "transparent") {
        ctx.fillStyle = layer.fill;
        ctx.fill();
      }
      if (layer.stroke && layer.strokeWidth > 0) {
        ctx.strokeStyle = layer.stroke;
        ctx.lineWidth = Math.max(2, layer.strokeWidth * (sizeW / 120));
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = layer.stroke;
      ctx.lineWidth = Math.max(4, layer.strokeWidth * (sizeW / 80));
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(inset, sizeH / 2);
      ctx.lineTo(sizeW - inset, sizeH / 2);
      ctx.stroke();
    }
    return canvas;
  }

  return null;
}
