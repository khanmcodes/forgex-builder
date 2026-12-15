#!/usr/bin/env node
/**
 * Inspect a garment GLB and print mesh ↔ configurator-piece mapping.
 * Usage: node scripts/audit-garment-glb.mjs [path/to/model.glb]
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultGlb = path.join(
  __dirname,
  "../public/models/model_R_neck_shirt.glb",
);
const glbPath = path.resolve(process.argv[2] ?? defaultGlb);

const buf = fs.readFileSync(glbPath);
const arrayBuffer = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);

const loader = new GLTFLoader();
loader.parse(arrayBuffer, "", (gltf) => {
  const materialUsers = new Map();
  const meshes = [];

  gltf.scene.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const geo = obj.geometry;
    const pos = geo.attributes.position;
    const idx = geo.index;
    const tris = idx ? idx.count / 3 : pos.count / 3;
    geo.computeBoundingBox();
    const bb = geo.boundingBox;
    const size = bb
      ? {
          x: +(bb.max.x - bb.min.x).toFixed(4),
          y: +(bb.max.y - bb.min.y).toFixed(4),
          z: +(bb.max.z - bb.min.z).toFixed(4),
        }
      : null;

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m, i) => {
      if (!m) return;
      const entry = materialUsers.get(m.uuid) ?? { name: m.name, users: [] };
      entry.users.push(`${obj.name}${mats.length > 1 ? `[${i}]` : ""}`);
      materialUsers.set(m.uuid, entry);
    });

    const groups = geo.groups?.length
      ? geo.groups
      : [{ start: 0, count: idx?.count ?? pos.count, materialIndex: 0 }];

    meshes.push({
      name: obj.name,
      parent: obj.parent?.name ?? "(root)",
      type: obj.type,
      vertices: pos.count,
      triangles: Math.floor(tris),
      bboxSize: size,
      materialGroups: groups.length,
      materials: mats.map((m) => ({
        name: m?.name ?? "(unnamed)",
        type: m?.type,
        uuid: m?.uuid,
      })),
    });
  });

  const shared = [...materialUsers.values()].filter((m) => m.users.length > 1);

  console.log(`\nFile: ${glbPath}\n`);
  console.log(JSON.stringify({ meshCount: meshes.length, meshes, sharedMaterials: shared }, null, 2));
}, (err) => {
  console.error(err);
  process.exit(1);
});