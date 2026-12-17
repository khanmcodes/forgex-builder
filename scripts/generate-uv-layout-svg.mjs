#!/usr/bin/env node
/**
 * Build UV layout SVG from garment GLB.
 *
 * Strategy: label each vertex by 3D region, bin UVs, flood-fill connected
 * components, then take the largest component AABB per panel. That avoids
 * world-space filters sucking body verts into sleeve AABBs (and neck/sleeve
 * overlaps from oversized boxes).
 *
 * Usage: node scripts/generate-uv-layout-svg.mjs [glbPath] [outSvg]
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const glbPath = path.resolve(
  process.argv[2] ??
    path.join(__dirname, "../public/models/model_R_neck_shirt2.glb"),
);
const outPath = path.resolve(
  process.argv[3] ??
    path.join(__dirname, "../public/uv/model_R_neck_shirt_uv.svg"),
);

const PANEL_META = [
  { id: "c1", name: "FRONT", fill: "#c8c8c8" },
  { id: "c2", name: "BACK", fill: "#c8c8c8" },
  { id: "c3", name: "LEFT SLEEVE", fill: "#c8c8c8" },
  { id: "c4", name: "RIGHT SLEEVE", fill: "#c8c8c8" },
  { id: "c5", name: "NECK", fill: "#c8c8c8" },
];

/** Mutually exclusive 3D labels (priority order). */
function labelVert(x, y, z) {
  if (y > 0.85 && Math.abs(x) < 0.35 && Math.abs(z) < 0.28) return "NECK";
  // Wearer facing −Z: −X = right arm, +X = left arm.
  if (x < -0.55 && y > -0.4 && y < 1.0) return "RIGHT SLEEVE";
  if (x > 0.55 && y > -0.4 && y < 1.0) return "LEFT SLEEVE";
  if (z > 0.12) return "FRONT";
  if (z < -0.12) return "BACK";
  return z >= 0 ? "FRONT" : "BACK";
}

function prepMesh(glb) {
  const root = glb.scene.clone(true);
  let mesh;
  root.traverse((o) => {
    if (o.name === "shirt" && o.isMesh) mesh = o;
  });
  if (!mesh) throw new Error("shirt mesh not found");
  mesh.geometry = mesh.geometry.clone();
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  box.getSize(size);
  const center = new THREE.Vector3();
  box.getCenter(center);
  const scale = 2.4 / size.y;
  root.scale.setScalar(scale);
  root.position.sub(center.multiplyScalar(scale));
  root.updateMatrixWorld(true);
  mesh.geometry.applyMatrix4(mesh.matrixWorld);
  return mesh;
}

/**
 * Largest UV connected component per 3D label (+ merge extra NECK islands
 * that sit in the same low-V collar band).
 */
function panelBoundsFromUvClusters(mesh, bin = 128, minVerts = 30) {
  const pos = mesh.geometry.attributes.position;
  const uv = mesh.geometry.attributes.uv;
  const cells = new Map();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const u = uv.getX(i);
    const v = uv.getY(i);
    const iu = Math.min(bin - 1, Math.max(0, Math.floor(u * bin)));
    const iv = Math.min(bin - 1, Math.max(0, Math.floor(v * bin)));
    const key = `${iu},${iv}`;
    let c = cells.get(key);
    if (!c) {
      c = { counts: {}, n: 0, u0: 1, u1: 0, v0: 1, v1: 0, iu, iv };
      cells.set(key, c);
    }
    const lab = labelVert(x, y, z);
    c.counts[lab] = (c.counts[lab] || 0) + 1;
    c.n++;
    c.u0 = Math.min(c.u0, u);
    c.u1 = Math.max(c.u1, u);
    c.v0 = Math.min(c.v0, v);
    c.v1 = Math.max(c.v1, v);
  }

  function majority(c) {
    let best = "?",
      n = 0;
    for (const [k, v] of Object.entries(c.counts)) {
      if (v > n) {
        n = v;
        best = k;
      }
    }
    return best;
  }

  const cellArr = [...cells.values()].map((c) => ({
    ...c,
    maj: majority(c),
    k: `${c.iu},${c.iv}`,
  }));
  const byKey = new Map(cellArr.map((c) => [c.k, c]));
  const visited = new Set();
  const components = [];

  for (const cell of cellArr) {
    if (visited.has(cell.k)) continue;
    const stack = [cell];
    visited.add(cell.k);
    const comp = {
      label: cell.maj,
      n: 0,
      u0: 1,
      u1: 0,
      v0: 1,
      v1: 0,
    };
    while (stack.length) {
      const cur = stack.pop();
      comp.n += cur.n;
      comp.u0 = Math.min(comp.u0, cur.u0);
      comp.u1 = Math.max(comp.u1, cur.u1);
      comp.v0 = Math.min(comp.v0, cur.v0);
      comp.v1 = Math.max(comp.v1, cur.v1);
      for (const [du, dv] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nk = `${cur.iu + du},${cur.iv + dv}`;
        const nb = byKey.get(nk);
        if (!nb || visited.has(nk) || nb.maj !== cell.maj) continue;
        visited.add(nk);
        stack.push(nb);
      }
    }
    if (comp.n >= minVerts) components.push(comp);
  }

  const byLabel = {};
  for (const c of components) {
    (byLabel[c.label] ||= []).push(c);
  }
  for (const list of Object.values(byLabel)) {
    list.sort((a, b) => b.n - a.n);
  }

  const out = {};
  for (const name of [
    "FRONT",
    "BACK",
    "LEFT SLEEVE",
    "RIGHT SLEEVE",
    "NECK",
  ]) {
    const list = byLabel[name];
    if (!list?.length) {
      console.warn(`No UV component for ${name}`);
      continue;
    }
    // Primary island = largest component.
    let u0 = list[0].u0;
    let u1 = list[0].u1;
    let v0 = list[0].v0;
    let v1 = list[0].v1;
    let n = list[0].n;

    // Collar often splits into two low-V islands — merge those in the same band.
    if (name === "NECK") {
      for (const c of list.slice(1)) {
        const sameBand =
          c.v1 < 0.06 && list[0].v1 < 0.06 && Math.abs(c.v0 - list[0].v0) < 0.02;
        if (!sameBand) continue;
        u0 = Math.min(u0, c.u0);
        u1 = Math.max(u1, c.u1);
        v0 = Math.min(v0, c.v0);
        v1 = Math.max(v1, c.v1);
        n += c.n;
      }
      // Keep neck on the collar strip only — yoke/shoulder UVs belong to FRONT.
      if (v1 > 0.06) {
        v1 = Math.min(v1, 0.035);
      }
    }

    out[name] = { n, u0, u1, v0, v1 };
  }

  // Merge front yoke / shoulder UV strips into FRONT. Those islands sit just
  // above the torso panel and often majority-label as NECK or BACK.
  if (out.FRONT) {
    const front = out.FRONT;
    const frontV1 = front.v1;
    for (const c of components) {
      if (c.n < 40 || c.label === "FRONT") continue;
      const touchesFrontU = c.u1 > front.u0 && c.u0 < front.u1;
      const yokeBand =
        touchesFrontU &&
        c.v0 >= 0.2 &&
        c.v0 <= front.v0 + 0.02 &&
        c.v1 <= 0.28;
      if (!yokeBand) continue;
      front.u0 = Math.min(front.u0, c.u0);
      front.u1 = Math.max(front.u1, c.u1);
      front.v0 = Math.min(front.v0, c.v0);
      // Keep torso v1 — only extend upward (lower V) into the yoke.
      front.v1 = frontV1;
      front.n += c.n;
    }
  }

  // Same for BACK: thin shoulder strips sit just below the back torso island
  // (often majority-labeled NECK).
  if (out.BACK) {
    const back = out.BACK;
    const backV1 = back.v1;
    for (const c of components) {
      if (c.n < 40 || c.label === "BACK") continue;
      const touchesBackU = c.u1 > back.u0 && c.u0 < back.u1;
      const yokeBand =
        touchesBackU &&
        c.v1 >= back.v0 - 0.02 &&
        c.v1 <= back.v0 + 0.02 &&
        c.v0 < back.v0 &&
        c.v0 >= 0.45;
      if (!yokeBand) continue;
      back.u0 = Math.min(back.u0, c.u0);
      back.u1 = Math.max(back.u1, c.u1);
      back.v0 = Math.min(back.v0, c.v0);
      back.v1 = backV1;
      back.n += c.n;
    }
  }

  return out;
}

function overlapArea(a, b) {
  const ou0 = Math.max(a.u0, b.u0);
  const ou1 = Math.min(a.u1, b.u1);
  const ov0 = Math.max(a.v0, b.v0);
  const ov1 = Math.min(a.v1, b.v1);
  if (ou1 <= ou0 || ov1 <= ov0) return 0;
  return (ou1 - ou0) * (ov1 - ov0);
}

const buf = fs.readFileSync(glbPath);
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const loader = new GLTFLoader();

loader.parse(ab, "", (gltf) => {
  const mesh = prepMesh(gltf);
  const bounds = panelBoundsFromUvClusters(mesh);

  const rects = PANEL_META.map((p) => {
    const b = bounds[p.name];
    if (!b) throw new Error(`Missing bounds for ${p.name}`);
    return { ...p, ...b };
  });

  // Sanity: panel AABBs must not overlap (AABB paint would bleed).
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const area = overlapArea(rects[i], rects[j]);
      if (area > 1e-6) {
        console.warn(
          `OVERLAP ${rects[i].name} x ${rects[j].name} area=${area.toFixed(6)}`,
        );
      }
    }
  }

  const rectsXml = rects
    .map((r) => {
      const w = r.u1 - r.u0;
      const h = r.v1 - r.v0;
      return `    <rect id="${r.id}" ElementName="${r.name}" x="${r.u0.toFixed(6)}" y="${r.v0.toFixed(6)}" width="${w.toFixed(6)}" height="${h.toFixed(6)}" fill="${r.fill}" />`;
    })
    .join("\n");

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Auto-generated from ${path.basename(glbPath)} — OpenGL UV (v=0 bottom). Regenerate: node scripts/generate-uv-layout-svg.mjs -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1" width="1024" height="1024">
  <defs />
  <g id="panels">
${rectsXml}
  </g>
</svg>
`;

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, svg);

  // Also emit TS snippet for uvPanelBounds bake.
  console.log("Wrote", outPath);
  for (const r of rects) {
    console.log(r.name, {
      n: r.n,
      u0: +r.u0.toFixed(6),
      u1: +r.u1.toFixed(6),
      v0: +r.v0.toFixed(6),
      v1: +r.v1.toFixed(6),
    });
  }
});
