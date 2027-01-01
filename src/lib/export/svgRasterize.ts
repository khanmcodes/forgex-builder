import { PRINT_PPI } from "@/lib/designDocument";

// Canvas encoders report a screen density (or none). A PNG pHYs chunk
// records both axes in pixels per metre, independently of the pixel data.
function densityChunk(ppi: number) {
  const chunk = new Uint8Array(21);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, 9);
  chunk.set([112, 72, 89, 115], 4); // pHYs
  const pixelsPerMetre = Math.round(ppi / 0.0254);
  view.setUint32(8, pixelsPerMetre);
  view.setUint32(12, pixelsPerMetre);
  chunk[16] = 1;
  let crc = 0xffffffff;
  for (const byte of chunk.subarray(4, 17)) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  view.setUint32(17, crc ^ 0xffffffff);
  return chunk;
}

async function setPrintDensity(png: Blob, ppi: number) {
  const bytes = await png.arrayBuffer();
  const view = new DataView(bytes);
  const parts: BlobPart[] = [];
  let start = 0;
  let wroteDensity = false;
  // Some readers prefer EXIF resolution to pHYs. Discard both screen-density
  // records from the canvas and write a single print density before IDAT.
  for (let offset = 8; offset + 12 <= bytes.byteLength;) {
    const end = offset + 12 + view.getUint32(offset);
    if (end > bytes.byteLength) break;
    const type = view.getUint32(offset + 4);
    if (type === 0x70485973 || type === 0x65584966) { // pHYs or eXIf
      parts.push(png.slice(start, offset));
      start = end;
    } else if (!wroteDensity && type === 0x49444154) { // IDAT
      parts.push(png.slice(start, offset), densityChunk(ppi));
      start = offset;
      wroteDensity = true;
    } else if (type === 0x49454e44 && wroteDensity) { // IEND
      return new Blob([...parts, png.slice(start)], { type: "image/png" });
    }
    offset = end;
  }
  throw new Error("Could not encode the print resolution.");
}

async function renderPrint(svg: string, widthMm: number, heightMm: number, ppi: number) {
  const width = Math.max(1, Math.round(widthMm * ppi / 25.4));
  const height = Math.max(1, Math.round(heightMm * ppi / 25.4));
  // Keep the millimetre viewBox. Give the SVG decoder a full-resolution
  // viewport even on browsers that rasterize at the image's intrinsic size.
  const source = svg.replace(/<svg\b[^>]*>/, root =>
    root.replace(/ width="[^"]*"/, ` width="${width}"`).replace(/ height="[^"]*"/, ` height="${height}"`));
  const url = URL.createObjectURL(new Blob([source], { type: "image/svg+xml;charset=utf-8" }));
  const canvas = document.createElement("canvas");
  try {
    const image = await loadImage(url);
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not allocate a print canvas.");
    ctx.drawImage(image, 0, 0, width, height);
    return await canvasToBlob(canvas, "image/png");
  } finally {
    canvas.width = canvas.height = 0;
    URL.revokeObjectURL(url);
  }
}

export async function svgStringToPngBlob(svg: string, widthMm: number, heightMm: number): Promise<Blob> {
  // Retry large panels at half resolution if the browser hits its canvas limit.
  let ppi = PRINT_PPI;
  let png: Blob;
  try {
    png = await renderPrint(svg, widthMm, heightMm, ppi);
  } catch {
    ppi = 150;
    png = await renderPrint(svg, widthMm, heightMm, ppi);
  }
  return setPrintDensity(png, ppi);
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("SVG rasterize failed"));
    img.src = url;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("PNG encode failed"))),
      type,
    );
  });
}