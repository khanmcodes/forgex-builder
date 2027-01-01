import type { ImagePrintLayer } from "./designDocument";

/** Destination of the whole source image relative to the visible print frame. */
export function imageFrame(layer: ImagePrintLayer) {
  const { widthMm: w, heightMm: h } = layer.transform;
  const { crop } = layer;
  const { w: sourceW, h: sourceH } = layer.naturalSize;
  const ratio = sourceW > 0 && sourceH > 0 ? sourceW / sourceH : w / h;
  const width = crop ? w / crop.w : Math.min(w, h * ratio);
  const height = crop ? h / crop.h : width / ratio;
  return {
    x: crop ? -crop.x * width : (w - width) / 2,
    y: crop ? -crop.y * height : (h - height) / 2,
    width,
    height,
    radius: Math.min(w, h) * (layer.cornerRadius ?? 0) / 100,
  };
}

/** Paint in layer coordinates. Callers handle the layer's rotation and flips. */
export function drawImageFrame(
  ctx: CanvasRenderingContext2D,
  layer: ImagePrintLayer,
  image: CanvasImageSource,
  width: number,
  height: number,
) {
  const box = imageFrame(layer);
  const { widthMm, heightMm } = layer.transform;
  ctx.save();
  ctx.scale(width / widthMm, height / heightMm);
  ctx.beginPath();
  if (box.radius) ctx.roundRect(0, 0, widthMm, heightMm, box.radius);
  else ctx.rect(0, 0, widthMm, heightMm);
  ctx.clip();
  if (layer.backgroundColor) {
    ctx.save();
    ctx.globalAlpha *= layer.backgroundOpacity ?? 1;
    ctx.fillStyle = layer.backgroundColor;
    ctx.fillRect(0, 0, widthMm, heightMm);
    ctx.restore();
  }
  ctx.drawImage(image, box.x, box.y, box.width, box.height);
  ctx.restore();
}
