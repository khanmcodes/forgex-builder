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
      (trimmed.includes("<svg") && !trimmed.startsWith("data:") && !trimmed.startsWith("http") && !trimmed.startsWith("blob:"))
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

/**
 * Rasterizes a print layer onto a transparent canvas for DecalGeometry.
 */
export async function createLayerDecalTexture(
  layer: PrintLayer,
  size = 1024,
): Promise<HTMLCanvasElement | null> {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.clearRect(0, 0, size, size);

  if (layer.type === "image") {
    const img = await loadImageSource(layer.src);
    if (!img) return null;
    // Contain-fit into canvas
    const scale = Math.min(size / img.width, size / img.height);
    const w = img.width * scale;
    const h = img.height * scale;
    ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
    return canvas;
  }

  if (layer.type === "text") {
    ctx.fillStyle = layer.fill;
    const fs = Math.max(28, Math.min(size * 0.28, layer.fontSize * 3.2));
    ctx.font = `${layer.fontWeight} ${fs}px ${layer.fontFamily}, sans-serif`;
    ctx.textAlign = layer.align ?? "center";
    ctx.textBaseline = "middle";
    const lines = layer.text.split(/\n/);
    const lineHeight = fs * (layer.lineHeight ?? 1.2);
    const blockH = lineHeight * lines.length;
    let y = size / 2 - blockH / 2 + lineHeight / 2;
    const tx =
      layer.align === "left"
        ? size * 0.08
        : layer.align === "right"
          ? size * 0.92
          : size / 2;
    for (const line of lines) {
      ctx.fillText(line, tx, y, size * 0.88);
      y += lineHeight;
    }
    return canvas;
  }

  if (layer.type === "shape") {
    if (layer.shapeKind === "rect") {
      if (layer.fill && layer.fill !== "transparent") {
        ctx.fillStyle = layer.fill;
        ctx.fillRect(size * 0.08, size * 0.08, size * 0.84, size * 0.84);
      }
      if (layer.stroke && layer.strokeWidth > 0) {
        ctx.strokeStyle = layer.stroke;
        ctx.lineWidth = Math.max(2, layer.strokeWidth * (size / 120));
        ctx.strokeRect(size * 0.08, size * 0.08, size * 0.84, size * 0.84);
      }
    } else if (layer.shapeKind === "circle") {
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size * 0.4, 0, Math.PI * 2);
      if (layer.fill && layer.fill !== "transparent") {
        ctx.fillStyle = layer.fill;
        ctx.fill();
      }
      if (layer.stroke && layer.strokeWidth > 0) {
        ctx.strokeStyle = layer.stroke;
        ctx.lineWidth = Math.max(2, layer.strokeWidth * (size / 120));
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = layer.stroke;
      ctx.lineWidth = Math.max(4, layer.strokeWidth * (size / 80));
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(size * 0.1, size / 2);
      ctx.lineTo(size * 0.9, size / 2);
      ctx.stroke();
    }
    return canvas;
  }

  return null;
}
