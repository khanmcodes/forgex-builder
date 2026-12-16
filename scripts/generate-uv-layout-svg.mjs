#!/usr/bin/env node
/**
 * Build UV layout SVG from garment GLB (panel AABBs in 0–1 UV space).
 * Usage: node scripts/generate-uv-layout-svg.mjs [glbPath] [outSvg]
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const glbPath = path.resolve(
  process.argv[2] ?? path.join(__dirname, "../public/models/model_R_neck_shirt2.glb"),
);
const outPath = path.resolve(
  process.argv[3] ?? path.join(__dirname, "../public/uv/model_R_neck_shirt_uv.svg"),
);

const PANELS = [
  {
    id: "c1",
    name: "FRONT",
    filter: (x, y, z) => z > 0.15 && Math.abs(x) < 0.45,
    fill: "#c8c8c8",
  },
  {
    id: "c2",
    name: "BACK",
    /**
     * Back torso island (V≈0.48–0.72). Excludes neck sheet at V<0.08 on the same
     * AABB — that band is panel c5.
     */
    filter: (x, y, z, u, v) =>
      z < -0.15 && Math.abs(x) < 0.45 && v > 0.35,
    fill: "#c8c8c8",
  },
  {
    id: "c3",
    name: "LEFT SLEEVE",
    filter: (x, y, z) => x < -0.45 && y > -0.5 && y < 0.9,
    fill: "#c8c8c8",
  },
  {
    id: "c4",
    name: "RIGHT SLEEVE",
    filter: (x, y, z) => x > 0.45 && y > -0.5 && y < 0.9,
    fill: "#c8c8c8",
  },
  {
    id: "c5",
    name: "NECK",
    filter: (x, y, z) => y > 0.55 && Math.abs(x) < 0.35 && Math.abs(z) < 0.25,
    fill: "#c8c8c8",
  },
];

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

function boundsForPanel(mesh, filter) {
  const pos = mesh.geometry.attributes.position;
  const uv = mesh.geometry.attributes.uv;
  const b = { n: 0, u0: 1, u1: 0, v0: 1, v1: 0 };
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const u = uv.getX(i);
    const v = uv.getY(i);
    if (!filter(x, y, z, u, v)) continue;
    b.n++;
    b.u0 = Math.min(b.u0, u);
    b.u1 = Math.max(b.u1, u);
    b.v0 = Math.min(b.v0, v);
    b.v1 = Math.max(b.v1, v);
  }
  return b;
}

const buf = fs.readFileSync(glbPath);
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const loader = new GLTFLoader();

loader.parse(ab, "", (gltf) => {
  const mesh = prepMesh(gltf);
  const rects = PANELS.map((p) => {
    const b = boundsForPanel(mesh, p.filter);
    if (b.n < 10) console.warn(`Low vert count for ${p.name}:`, b.n);
    if (p.name === "LEFT SLEEVE") {
      // Front/outer arm island (avoids back-of-arm + chest overlap).
      b.u0 = Math.max(b.u0, 0.016209);
      b.u1 = Math.min(b.u1, 0.090683);
      b.v0 = Math.max(b.v0, 0.1);
      b.v1 = Math.min(b.v1, 0.2);
    }
    if (p.name === "RIGHT SLEEVE") {
      b.u0 = Math.max(b.u0, 0.124983);
      b.v1 = Math.min(b.v1, 0.244741);
    }
    if (p.name === "NECK") {
      b.v1 = Math.min(b.v1, 0.12);
    }
    return { ...p, ...b };
  });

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
  console.log("Wrote", outPath);
  console.log(rects);
});