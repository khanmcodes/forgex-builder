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
  if(v < .06 || v > .2) {
    close(result.getX(i),u);
    close(result.getY(i),v);
  } else {
    const pieceId = positions[i][0] > 0 ? 'sleeve-left' : 'sleeve-right';
    const { u0, u1, v0, v1 } = resolvePieceUvMapping('tee',pieceId).window;
    close(result.getY(i), Math.max(v0, Math.min(v1, v)));
    const side = pieceId === 'sleeve-left' ? 1 : -1;
    const edge = side === 1 ? u1 : u0;
    const fromCuff = side * (edge - result.getX(i));
    const originalGap = side * (edge - u) / (u1 - u0);
    assert.ok(fromCuff <= u1 - u0 + 1e-6, 'Shoulder must stay on its sleeve');
    if (originalGap < .052) {
      assert.ok(fromCuff < 0 && fromCuff > -.002, 'Folded fabric must only sample the sleeve fabric padding');
    } else {
      assert.ok(fromCuff >= -1e-6, 'Visible artwork must stay in the printable island');
    }
  }
  if(Math.abs(result.getX(i)-u)>1e-5) changed++;
}
assert.ok(changed>1000, 'Both sleeves must be calibrated');
const { printLayerToUvDecal } = require('../src/lib/uvConfigurator/printLayerBridge.ts');
for(const pieceId of ['sleeve-left','sleeve-right']) {
  const m = resolvePieceUvMapping('tee',pieceId);
  assert.deepEqual(m.content, {...m.window,s:m.s}); // no invisible margins
  // At the centre of the sleeve, the lowest physical ring is the cuff.
  // The vertices after it turn back up into the shirt.
  const { u0, u1, v0, v1 } = m.window;
  const sign = pieceId === 'sleeve-left' ? 1 : -1;
  const cuffU = sign === 1 ? u1 : u0;
  const middle = positions.map((_, i) => i).filter(i =>
    uv[i][0] >= u0 && uv[i][0] <= u1 &&
    Math.abs(uv[i][1] - (v0 + v1) / 2) < .025 * (v1 - v0));
  const hem = middle.reduce((a,b) => positions[a][1] < positions[b][1] ? a : b);
  close(result.getX(hem), cuffU);
  const gapMm = 4;
  const lastLetter = uvRectForLayer(pieceId, {
    xMm: m.pieceW / 2 - 10, yMm: m.pieceH - gapMm - 20, widthMm: 20, heightMm: 20,
  }, 'tee');
  const endU = sign === 1 ? lastLetter.u1 : lastLetter.u0;
  const actualGapMm = sign * (result.getX(hem) - endU) * m.pieceH / (u1 - u0);
  assert.ok(Math.abs(actualGapMm - gapMm) < 0.01, pieceId + ' lost the gap below the last letter');
  for(const yMm of [-20,0,m.pieceH/2,m.pieceH-20]) {
    const t = {xMm:m.pieceW/2-40,yMm,widthMm:80,heightMm:20};
    const r = uvRectForLayer(pieceId,t,'tee');
    const centerU = (r.u0+r.u1)/2;
    const centerV = (r.v0+r.v1)/2;
    const inverse = uvCenterToPieceTopLeftMm(pieceId,centerU,centerV,80,20,'tee','outside');
    close(inverse.xMm,t.xMm); close(inverse.yMm,Math.max(0,yMm));
    close(r.u1-r.u0,20/m.pieceH*(m.window.u1-m.window.u0));
    // A rotated text box must reach exactly the same seam as its position.
    // Local X goes around the arm (V), local Y toward the cuff (U).
    const decal = printLayerToUvDecal({
      id: 'overhang', type: 'text', pieceId, text: 'Your text',
      transform: { ...t, rotationDeg: -90, opacity: 1 },
    }, 'tee', 'outside');
    close(decal.w * (decal.scaleV ?? 1), t.widthMm * (m.window.v1-m.window.v0) / m.pieceW);
    close(decal.h * (decal.scaleU ?? 1), r.u1-r.u0);
    close(decal.rot - decal.sheetRotation, -Math.PI / 2);
    if(yMm === -20) assert.ok(pieceId==='sleeve-left' ? r.u1<=m.window.u0+1e-7 : r.u0>=m.window.u1-1e-7, 'Artwork above shoulder stays outside UV island');
  }
}
console.log('Sleeve UV checks passed: both GLB islands, source isolation, other pieces, edge clipping, sizing, and inverse mapping.');

const { paintInteriorFabric } = require('../src/lib/uvConfigurator/interiorFabric.ts');
const interior = gltf.meshes.find(m => m.name === 'interior').primitives[0];
const liningUv = attribute(interior.attributes.TEXCOORD_0, 2);
const lining = new THREE.BufferGeometry();
lining.setAttribute('uv', new THREE.Float32BufferAttribute(liningUv.flat(), 2));
const colors = {front:'#000000', back:'#ff0000', 'sleeve-left':'#00ff00', 'sleeve-right':'#0000ff', 'neck-rib':'#ffffff'};
paintInteriorFabric(lining, colors, null, 1, 1);
const rgb = lining.getAttribute('color');
const counts = {};
for (let i = 0; i < liningUv.length; i++) {
  const [u,v] = liningUv[i];
  const piece = v < .4 ? (u < .35 ? 'sleeve-right' : 'sleeve-left') : (u < .35 ? 'front' : 'back');
  const actual = new THREE.Color().fromBufferAttribute(rgb, i);
  assert.equal('#' + actual.getHexString(), colors[piece], 'Incorrect lining colour at vertex ' + i);
  counts[piece] = (counts[piece] || 0) + 1;
}
console.log('Interior fabric checks passed', counts);

// Use the same GLB fixture to catch base-colour gaps around full-panel art.
const { calibrateBodyUvs } = require('../src/lib/uvConfigurator/calibrateBodyUvs.ts');
const { PATTERN_PIECES } = require('../src/components/editor/sewing-pattern/patternData.ts');
const { buildPiecePath } = require('../src/components/editor/sewing-pattern/patternShapes.ts');
const shirt = calibrated.clone();
calibrateBodyUvs(shirt, 'tee');
const mapped = shirt.getAttribute('uv');
for (const id of ['front', 'back']) {
  const { window: win, content, pieceW, pieceH } = resolvePieceUvMapping('tee', id);
  const piece = PATTERN_PIECES.find(p => p.id === id);
  const path = buildPiecePath(piece, 0, 0, pieceW, pieceH);
  const outline = [...path.matchAll(/[ML]([\d.]+)\s+([\d.]+)/g)].map(m => [+m[1], +m[2]]);
  const points = new Map();
  for (const [i, [u, v]] of uv.entries()) {
    if (u < win.u0 - 1e-6 || u > win.u1 + 1e-6 || v < win.v0 - 1e-6 || v > win.v1 + 1e-6) continue;
    const x = (mapped.getX(i) - content.u0) / content.s;
    const y = (mapped.getY(i) - content.v0) / content.s;
    points.set(i, [x, y]);
  }
  function checkPrint(x, y) {
    let inside = false;
    for (let j = 1; j < outline.length; j++) {
      const [a, b] = outline[j-1], [c, d] = outline[j];
      if ((b > y) !== (d > y) && x < a + (c-a)*(y-b)/(d-b)) inside = !inside;
    }
    assert.ok(inside, id + ' samples unprinted fabric at ' + [x, y]);
  }
  assert.ok(points.size > 3000);
  for (const [x, y] of points.values()) checkPrint(x, y);
  // A straight mesh edge can cross a curved neckline even if both ends fit.
  for (let i = 0; i < shirt.index.count; i += 3) {
    for (let k = 0; k < 3; k++) {
      const a = points.get(shirt.index.getX(i + k));
      const b = points.get(shirt.index.getX(i + (k + 1) % 3));
      if (a && b) checkPrint((a[0]+b[0])/2, (a[1]+b[1])/2);
    }
  }
  const xs = [...points.values()].map(p => p[0]);
  const ys = [...points.values()].map(p => p[1]);
  assert.ok(Math.min(...xs) < 3 && Math.max(...xs) > pieceW - 3, 'Both side seams must reach the print');
  assert.ok(Math.min(...ys) < 3 && Math.max(...ys) > pieceH - 3, 'Shoulders and hem must reach the print');
  console.log(id, points.size, 'vertices and all edge midpoints inside the sewing outline');
}
