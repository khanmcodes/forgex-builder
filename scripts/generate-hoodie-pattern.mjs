// Run with node scripts/generate-hoodie-pattern.mjs after replacing the source pair.
import { readFileSync, writeFileSync, copyFileSync } from "node:fs";

const svg = readFileSync("src/Models/hoodie_design_10 2.svg", "utf8");
const panels = new Map();
for (const [tag] of svg.matchAll(/<path\b[^>]*>/g)) {
  const name = tag.match(/ElementName="([^"]+)"/)?.[1];
  if (!name || name === "ELEMENT 1") continue;
  const paths = tag.match(/ d="([^"]+)"/)[1].split("M").slice(1);
  panels.set(name, paths.map(path => {
    let x = 0, y = 0;
    return Array.from(("M"+path).matchAll(/([MLHV])([\d.]+)(?:[ ,]+([\d.]+))?/g), ([, cmd, a, b]) => {
      if (cmd !== "V") x = Number(a);
      if (cmd !== "H") y = Number(cmd === "V" ? a : b);
      return [x, y];
    });
  }));
}

// Approximate physical scale inferred from the GLB surface area vs UV triangle area.
const cmPerPixel = 0.128;
const atlasSize = 2048;
if (!svg.includes('viewBox="0 0 2048 2048"')) throw new Error("Unexpected hoodie atlas size");
function panel(id, label, kind, source, indices, xCm, yCm, turn = 0) {
  const paths = indices.map(i => panels.get(source)[i]);
  if (paths.some(path => !path?.length)) throw new Error("Missing island on " + source);
  const points = paths.flat();
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  const w = Math.max(...xs) - x, h = Math.max(...ys) - y;
  const outline = paths.map(path => path.map(([u,v], index) => {
    const a = (u-x)/w, b = (v-y)/h;
    const [px,py] = turn === 90 ? [b,1-a] : turn === -90 ? [1-b,a] : [a,b];
    return (index ? "L" : "M") + px.toFixed(6) + " " + py.toFixed(6);
  }).join(" ") + " Z").join(" ");
  // The wrist ribs turn back halfway along V. Edit only the finished face,
  // but retain the unfolded cut height for print files and sewing marks.
  const heightCm = +((turn ? w : h)*cmPerPixel).toFixed(2);
  const folded = id === "cuff-left" || id === "cuff-right";
  return {id, label, kind, cut: 1, xCm, yCm,
    widthCm: +((turn ? h : w)*cmPerPixel).toFixed(2),
    heightCm: folded ? heightCm / 2 : heightCm,
    ...(folded ? { folded: true } : {}),
    atlas: { x, y, w: +w.toFixed(5), h: +h.toFixed(5), turn }, outline};
}

// Atlas labels CUFF and WAISTBAND are reversed on the mesh. Each hood
// half is packed sideways, with the opening towards the top of the atlas.
const pieces = [
  panel("hoodie-front","Front","body","FRONT",[0],2,2),
  panel("hoodie-back","Back","body","BACK",[0],63,2),
  panel("hoodie-sleeve-left","Left sleeve","sleeve","LEFT SLEEVE",[0],2,84),
  panel("hoodie-sleeve-right","Right sleeve","sleeve","RIGHT SLEEVE",[0],51,84),
  panel("hood-left","Left hood","body","HOOD",[0,1],124,2,90),
  panel("hood-right","Right hood","body","HOOD",[2,3],124,48,-90),
  panel("pocket","Kangaroo pocket","body","POCKET",[0,1,2],124,94),
  panel("waistband","Waistband","rib","CUFF",[0],2,154),
  panel("cuff-left","Left cuff","rib","WAISTBAND",[1],103,132),
  panel("cuff-right","Right cuff","rib","WAISTBAND",[0],131,132),
];
writeFileSync("src/components/editor/sewing-pattern/hoodiePattern.ts",
  "// Generated from the supplied UV layout by scripts/generate-hoodie-pattern.mjs.\n" +
  'import type { PatternPieceData } from "./patternData";\n\n' +
  "export const HOODIE_ATLAS_SIZE = " + atlasSize + ";\n" +
  "export const hoodie = " + JSON.stringify(pieces, null, 2) +
  " as const satisfies readonly PatternPieceData[];\n");
copyFileSync("src/Models/hoodie.glb","public/models/hoodie.glb");
