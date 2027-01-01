import type { PrintLayer } from "@/lib/designDocument";

// Self-hosted Latin WOFF2 files and their OFL licenses live in public/fonts/jersey.
export const JERSEY_FONTS = [
  { label: "Graduate", file: "graduate" },
  { label: "Anton", file: "anton" },
  { label: "Bebas Neue", file: "bebas-neue" },
  { label: "Oswald", file: "oswald", weight: "200 700" },
  { label: "Teko", file: "teko", weight: "300 700" },
  { label: "Bungee", file: "bungee" },
  { label: "Russo One", file: "russo-one" },
  { label: "Orbitron", file: "orbitron", weight: "400 900" },
  { label: "Black Ops One", file: "black-ops-one" },
  { label: "Saira Stencil One", file: "saira-stencil-one" },
  { label: "Fugaz One", file: "fugaz-one" },
  { label: "Racing Sans One", file: "racing-sans-one" },
].map(font => ({ ...font, value: `${font.label}, sans-serif` }));

const loaded = new Map<string, Promise<ArrayBuffer>>();

export function loadJerseyFont(family: string) {
  const font = JERSEY_FONTS.find(item => item.value === family);
  if (!font) return;
  const existing = loaded.get(family);
  if (existing) return existing;

  const request = fetch(`/fonts/jersey/${font.file}.woff2`).then(async response => {
    if (!response.ok) throw new Error(`Could not load ${font.label}`);
    const bytes = await response.arrayBuffer();
    const face = new FontFace(font.label, bytes, { weight: font.weight ?? "400" });
    document.fonts.add(await face.load());
    return bytes;
  });
  loaded.set(family, request);
  request.catch(() => loaded.delete(family));
  return request;
}

export async function loadDraftFonts(layers: PrintLayer[]) {
  const families = new Set(layers.flatMap(layer => layer.type === "text" ? [layer.fontFamily] : []));
  // A missing font must not block recovery of the rest of a saved design.
  await Promise.allSettled(Array.from(families, loadJerseyFont));
}

// Rasterized SVG images cannot access document fonts. Embed only faces used by this SVG.
export async function embedJerseyFonts(svg: string) {
  const fonts = JERSEY_FONTS.filter(font => svg.includes(`font-family="${font.value}"`));
  if (!fonts.length) return svg;
  const rules = await Promise.all(fonts.map(async font => {
    const bytes = await loadJerseyFont(font.value);
    if (!bytes) throw new Error(`Missing font: ${font.label}`);
    const base64 = btoa(String.fromCharCode(...new Uint8Array(bytes)));
    return `@font-face{font-family:'${font.label}';font-weight:${font.weight ?? "400"};src:url(data:font/woff2;base64,${base64}) format('woff2')}`;
  }));
  return svg.replace(/<svg\b[^>]*>/, tag => `${tag}<style>${rules.join("")}</style>`);
}
