/** Run with node scripts/check-hoodie-uv.cjs. Exercises production TS mappings. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const resolve = Module._resolveFilename;
Module._resolveFilename = function (id, ...args) {
  return resolve.call(this, id.startsWith('@/') ? path.join(root, 'src', id.slice(2)) : id, ...args);
};
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpile(
  fs.readFileSync(filename, 'utf8'),
  { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
), filename);
const { HOODIE_PIECES } = require('@/components/editor/sewing-pattern/patternData');
const { printLayersToUvDecals } = require('@/lib/uvConfigurator/printLayerBridge');
const { uvCenterToPieceTopLeftMm } = require('@/lib/printUvCalibration');
const { patternPieceIds, pieceSizeMm, buildPatternPieceSvg } = require('@/lib/export/patternPieceSvg');
const createDecoderModule = require('../public/draco/draco_wasm_wrapper.js');

async function checkHoodie() {
  assert.equal(patternPieceIds().length, 5);
  assert.deepEqual(patternPieceIds('hoodie'), HOODIE_PIECES.map(p => p.id));
  const glb = fs.readFileSync(path.join(root, 'public/models/hoodie.glb'));
  const length = glb.readUInt32LE(12);
  const doc = JSON.parse(glb.subarray(20, 20 + length).toString());
  const binary = glb.subarray(28 + length);
  const print = doc.nodes.find(node => node.name === 'hoodie');
  const primitive = doc.meshes[print.mesh].primitives[0];
  const compression = primitive.extensions.KHR_draco_mesh_compression;
  const view = doc.bufferViews[compression.bufferView];
  const d = await createDecoderModule({
    wasmBinary: fs.readFileSync(path.join(root, 'public/draco/draco_decoder.wasm')),
  });
  const decoder = new d.Decoder();
  const buffer = new d.DecoderBuffer();
  const mesh = new d.Mesh();
  const coords = new d.DracoFloat32Array();
  const data = binary.subarray(view.byteOffset, view.byteOffset + view.byteLength);
  buffer.Init(new Int8Array(data), data.length);
  assert(decoder.DecodeBufferToMesh(buffer, mesh).ok());
  const uv = decoder.GetAttributeByUniqueId(mesh, compression.attributes.TEXCOORD_0);
  decoder.GetAttributeFloatForAllPoints(mesh, uv, coords);
  const positions = new d.DracoFloat32Array();
  const position = decoder.GetAttributeByUniqueId(mesh, compression.attributes.POSITION);
  decoder.GetAttributeFloatForAllPoints(mesh, position, positions);
  const cuffs = new Map();
  const counts = new Map();
  for (let i = 0; i < mesh.num_points(); i++) {
    const x = coords.GetValue(2*i) * 2048;
    const y = coords.GetValue(2*i+1) * 2048;
    const matches = HOODIE_PIECES.filter(({atlas: a}) =>
      x >= a.x-.1 && x <= a.x+a.w+.1 && y >= a.y-.1 && y <= a.y+a.h+.1);
    // These pocket bindings are tinted, but carry no artwork.
    if ((x >= 488 && x <= 584 && y >= 555 && y <= 706) ||
        (x >= 1168 && x <= 1317 && y >= 812 && y <= 863)) {
      assert.equal(matches.length, 0);
      continue;
    }
    assert.equal(matches.length, 1, "Unexpected island at " + x + "," + y);
    const id = matches[0].id;
    if (id.startsWith("cuff-")) {
      const a = matches[0].atlas;
      if (!cuffs.has(id)) cuffs.set(id, []);
      cuffs.get(id).push({
        u: (x - a.x) / a.w, v: (y - a.y) / a.h,
        x: positions.GetValue(i*3), y: positions.GetValue(i*3+1), z: positions.GetValue(i*3+2),
      });
    }
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  for (const panel of HOODIE_PIECES) {
    assert(counts.get(panel.id) > 0, panel.id);
    const { x, y, w, h, turn } = panel.atlas;
    const transform = { xMm: panel.widthCm*4-8, yMm: panel.heightCm*6-6,
      widthMm: 16, heightMm: 12, rotationDeg: 22, opacity: 1 };
    const layer = { id: panel.id, type: 'text', pieceId: panel.id, visible: true, side: 'outside', transform };
    const [decal] = printLayersToUvDecals([layer], 'hoodie', 'outside');
    // An asymmetric test point detects hood rotations and swapped UV directions.
    assert(Math.abs(decal.u*2048 - x - (turn === -90 ? .6 : .4)*w) < .01);
    if (panel.folded) {
      // The cut strip includes both faces, but the print has the same physical
      // scale as the other panels and must never extend onto the inside.
      const cutMm = pieceSizeMm(panel.id).h;
      assert.equal(cutMm, panel.heightCm * 20);
      const svg = buildPatternPieceSvg(panel.id, {
        bleedMm: 0, includeAnnotations: false, layers: [], colorMode: "solid",
        pieceColors: { [panel.id]: "#ffffff" }, patternSide: "outside",
      });
      assert(svg.includes('height="' + cutMm + 'mm"'));
      const clip = svg.match(/<clipPath[^>]*><path d="([^"]+)"/)[1];
      const ys = Array.from(clip.matchAll(/[ML][\d.]+ ([\d.]+)/g), match => +match[1]);
      assert(Math.abs(Math.max(...ys) - cutMm / 2) < .01);
      const centered = {
        ...layer, transform: { ...transform, xMm: panel.widthCm*5 - 8, yMm: panel.heightCm*5 - 6 },
      };
      const [center] = printLayersToUvDecals([centered], 'hoodie', 'outside');
      assert(Math.abs(center.v * 2048 - y - .75*h) < .01);
      assert(Math.abs(center.h * Math.abs(center.scaleV) * 2048 - 12 / 1.28) < .01);
      // The outside of the folded rib is the larger of the two concentric
      // rings. Verify this from the decoded geometry, not the SVG label.
      const points = cuffs.get(panel.id);
      const ring = v => points.filter(p => Math.abs(p.v - v) < .02);
      const avg = (rows, read) => rows.reduce((sum, p) => sum + read(p), 0) / rows.length;
      const midX = avg(points, p => p.x), midZ = avg(points, p => p.z);
      const radius = v => avg(ring(v), p => Math.hypot(p.x-midX,p.z-midZ));
      assert(radius(.75) > radius(.25));
      assert(avg(ring(.9), p => p.y) > avg(ring(.55), p => p.y));
      assert(decal.scaleV < 0, "Upright cuff text must run toward decreasing V");
      assert(Math.abs(decal.v*2048 - y - .7*h) < .01);
      assert(Math.abs(decal.clip.v0 * 2048 - y - .5*h) < .01);
      assert(Math.abs(decal.clip.v1 * 2048 - y - h) < .01);
      // At the outer arm, U increases to the viewer's right on both wrists.
      const frontZ = u => avg(points.filter(p => Math.abs(p.u-u)<.025 && p.v > .6), p => p.z);
      assert((frontZ(.4) - frontZ(.6)) * midX > 0);
    } else {
      assert(Math.abs(decal.v*2048 - y - (turn === 90 ? .4 : .6)*h) < .01);
    }
    assert(Math.abs(decal.sheetRotation - turn*Math.PI/180) < 1e-6);
    const local = uvCenterToPieceTopLeftMm(panel.id, decal.u, decal.v, 16, 12, 'hoodie', 'outside');
    assert(Math.abs(local.xMm - transform.xMm) < .001);
    assert(Math.abs(local.yMm - transform.yMm) < .001);
  }
  console.log("Hoodie UV checks passed:", mesh.num_points(), "vertices,", counts.size, "panels");
  for (const item of [positions, coords, mesh, buffer, decoder]) d.destroy(item);
}

checkHoodie().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
