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
const THREE = require('three');
const { calibrateSleeveUvs } = require('../src/lib/uvConfigurator/calibrateSleeveUvs.ts');
const { resolvePieceUvMapping, uvRectForLayer, uvCenterToPieceTopLeftMm } = require('../src/lib/printUvCalibration.ts');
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

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv.flat(), 2));
geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions.flat(), 3));
const ia = gltf.accessors[primitive.indices];
const iv = gltf.bufferViews[ia.bufferView];
const stride = ia.componentType === 5125 ? 4 : 2;
const offset = (iv.byteOffset || 0) + (ia.byteOffset || 0);
geometry.setIndex(Array.from({length: ia.count}, (_,i) => stride === 4 ? binary.readUInt32LE(offset+i*stride) : binary.readUInt16LE(offset+i*stride)));
const calibrated = calibrateSleeveUvs(geometry);
const result = calibrated.getAttribute('uv');
const close = (a,b) => assert.ok(Math.abs(a-b)<1e-6, `${a} != ${b}`);
let changed = 0;
for(let i=0;i<uv.length;i++) {
  const [u,v] = uv[i];
  assert.ok(Number.isFinite(result.getX(i)) && Number.isFinite(result.getY(i)));
  close(geometry.getAttribute('uv').getX(i),u); // cached source is untouched
  close(result.getY(i),v); // circumference and handedness are preserved
  if(v < .06 || v > .2) close(result.getX(i),u); // body and collar untouched
  if(Math.abs(result.getX(i)-u)>1e-5) changed++;
}
assert.ok(changed>1000, 'Both sleeves must be calibrated');
for(const pieceId of ['sleeve-left','sleeve-right']) {
  const m = resolvePieceUvMapping('tee',pieceId);
  assert.deepEqual(m.content, {...m.window,s:m.s}); // no invisible margins
  for(const yMm of [-20,0,m.pieceH/2,m.pieceH-20]) {
    const t = {xMm:m.pieceW/2-40,yMm,widthMm:80,heightMm:20};
    const r = uvRectForLayer(pieceId,t,'tee');
    const centerU = (r.u0+r.u1)/2;
    const centerV = (r.v0+r.v1)/2;
    const inverse = uvCenterToPieceTopLeftMm(pieceId,centerU,centerV,80,20,'tee','outside');
    close(inverse.xMm,t.xMm); close(inverse.yMm,Math.max(0,yMm));
    close(r.u1-r.u0,20/m.pieceH*(m.window.u1-m.window.u0));
    if(yMm === -20) assert.ok(pieceId==='sleeve-left' ? r.u1<=m.window.u0+1e-7 : r.u0>=m.window.u1-1e-7, 'Artwork above shoulder stays outside UV island');
  }
}
console.log('Sleeve UV checks passed: both GLB islands, source isolation, other pieces, edge clipping, sizing, and inverse mapping.');
