/** Run with node scripts/check-collar-uv.cjs. Exercises production TS mappings. */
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
const { resolvePieceUvMapping, uvRectForLayer, uvCenterToPieceTopLeftMm } = require('../src/lib/printUvCalibration.ts');
const { printLayersToUvDecals } = require('../src/lib/uvConfigurator/printLayerBridge.ts');
const model = 't-shirt-flat';
const mapping = resolvePieceUvMapping(model, 'neck-rib');
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, `${a} != ${b}`);
const transform = { xMm: (mapping.pieceW - 100) / 2, yMm: (mapping.pieceH - 12) / 2, widthMm: 100, heightMm: 12, rotationDeg: 0, opacity: 1 };
const layer = { id: 'collar-test', type: 'text', text: 'Your text', fontSize: 20, fontFamily: 'Arial', fontWeight: 400, fill: '#000000', align: 'center', visible: true, zIndex: 0, side: 'outside', pieceId: 'neck-rib', transform };
const decals = printLayersToUvDecals([layer], model, 'outside');
const center = decals.find(d => d.id.endsWith(':0'));
close(center.u, .1299);
close(center.v, (mapping.window.v0 + mapping.window.v1) / 2);
close(center.h * center.scaleV / (mapping.window.v1 - mapping.window.v0), 12 / mapping.pieceH);
assert.equal(decals.length, 3);
for (const xMm of [0, 150, mapping.pieceW - 100]) {
  const rect = uvRectForLayer('neck-rib', { ...transform, xMm }, model);
  const period = mapping.window.u1 - mapping.window.u0;
  const u = mapping.window.u0 + ((((rect.u0 + rect.u1) / 2 - mapping.window.u0) % period) + period) % period;
  const inverse = uvCenterToPieceTopLeftMm('neck-rib', u, (rect.v0 + rect.v1) / 2, 100, 12, model, 'outside');
  close(inverse.xMm, xMm); close(inverse.yMm, transform.yMm);
}
// Other parts keep one stamp and their original uniform UV scale.
for (const pieceId of ['front', 'back', 'sleeve-left', 'sleeve-right']) {
  const result = printLayersToUvDecals([{ ...layer, pieceId }], model, 'outside');
  assert.equal(result.length, 1); assert.equal(result[0].scaleV, undefined);
}
// Verify against the actual GLB, independently of calibration constants:
// the centered stamp must land on the outer front center of the collar.
const bytes = fs.readFileSync(path.join(root, 'public/models/model_R_neck_shirt.glb'));
const jsonLength = bytes.readUInt32LE(12);
const gltf = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString());
const binary = bytes.subarray(28 + jsonLength);
function attribute(index, dimensions) {
  const accessor = gltf.accessors[index]; const view = gltf.bufferViews[accessor.bufferView];
  const start = (view.byteOffset || 0) + (accessor.byteOffset || 0);
  return Array.from({ length: accessor.count }, (_, i) => Array.from({ length: dimensions }, (_, j) => binary.readFloatLE(start + i * (view.byteStride || dimensions * 4) + j * 4)));
}
const primitive = gltf.meshes.find(m => m.name === 'shirt').primitives[0];
const uv = attribute(primitive.attributes.TEXCOORD_0, 2);
const positions = attribute(primitive.attributes.POSITION, 3);
let nearest = 0, error = Infinity;
uv.forEach(([u,v], i) => { const e = (u-center.u)**2 + (v-center.v)**2; if(e < error) {error=e; nearest=i;} });
assert.ok(Math.abs(positions[nearest][0]) < .015, 'Text center must be at front center, not the side');
assert.ok(positions[nearest][2] > .025, 'Text must be on the front-facing collar');
assert.ok(uv[nearest][1] > .0293, 'Text must be on the outer half of the folded rib');
console.log('Collar UV checks passed: GLB alignment, outer-face sizing, seam wrapping, inverse mapping, and other parts.');
