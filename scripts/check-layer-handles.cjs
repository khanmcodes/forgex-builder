/** Run node scripts/check-layer-handles.cjs to test print geometry and output. */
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
const {resizePrintLayer} = require('@/lib/patternLayerGeometry.ts')
const {imageFrame,drawImageFrame} = require('@/lib/printImageFrame.ts')
const {standalonePrintLayerSvg} = require('@/lib/export/printLayerMarkup.ts')
const {getTextLayerSvgLayout, drawTextLayer} = require('@/lib/textLayerSvgShared.ts')

const transform = { xMm: 20, yMm: 80, widthMm: 160, heightMm: 80, rotationDeg: 0, opacity: 1 };
const base = { id: 'test', visible: true, side: 'outside', pieceId: 'front', transform };
const photo = { ...base, type: 'image', src: 'logo.png', naturalSize: { w: 800, h: 400 } };
const label = { ...base, type: 'text', text: 'West', fontFamily: 'Arial', fontSize: 70, fontWeight: 400, align: 'center', fill: '#000' };
const close = (a,b) => assert.ok(Math.abs(a-b) < 1e-6, `${a} vs ${b}`);
const drag = (layer, handle, x, y) => ({
  ...layer, ...resizePrintLayer(layer, handle, x, y, false),
});

function fixedPoint(t, x, y) {
  const a = t.rotationDeg * Math.PI / 180;
  return [
    t.xMm + t.widthMm / 2 + (x * t.widthMm * Math.cos(a) - y * t.heightMm * Math.sin(a)) / 2,
    t.yMm + t.heightMm / 2 + (x * t.widthMm * Math.sin(a) + y * t.heightMm * Math.cos(a)) / 2,
  ];
}

for (const rotationDeg of [0, 23, 90, -90, 156, 270]) {
  const a = rotationDeg * Math.PI / 180;
  for (const mirrored of [true, false]) {
    for (const flippedVertical of [true, false]) {
      const layer = { ...photo, mirrored, flippedVertical, transform: { ...transform, rotationDeg } };
      for (const edge of ['w','e','n','s','nw','ne','sw','se']) {
        const x = edge.includes('w') ? 1 : edge.includes('e') ? -1 : 0;
        const y = edge.includes('n') ? 1 : edge.includes('s') ? -1 : 0;
        const next = drag(layer, edge,
          20 * x * Math.cos(a) - 10 * y * Math.sin(a),
          20 * x * Math.sin(a) + 10 * y * Math.cos(a),
        );
        const before = fixedPoint(layer.transform, x, y);
        const after = fixedPoint(next.transform, x, y);
        close(before[0], after[0]);
        close(before[1], after[1]);
        const frame = imageFrame(next);
        close(frame.width / frame.height, 2);
        if (edge.length === 1) {
          close(frame.width, 160);
          close(frame.height, 80);
          close(next.crop.x, (mirrored ? -x : x) > 0 ? .125 : 0);
          close(next.crop.y, (flippedVertical ? -y : y) > 0 ? .125 : 0);
        } else {
          close(next.transform.widthMm / next.transform.heightMm, 2);
        }
      }
    }
  }
}

const { fitTextTransformToContent, measureTextLayerBoxMm } = require('@/lib/textLayerMeasure.ts');
const layout = l => getTextLayerSvgLayout(l, l.transform.widthMm, l.transform.heightMm, 'id');
const name = { ...label, text: 'West Coast Team' };
const narrow = drag(name, 'w', 40, 0);
close(narrow.fontSize, name.fontSize);
close(narrow.transform.widthMm, 120);
close(narrow.transform.xMm + narrow.transform.widthMm, transform.xMm + transform.widthMm);
assert.deepEqual(layout(narrow).lines, ['West', 'Coast', 'Team']);
close(layout(narrow).fontMm, layout(name).fontMm);
assert.equal(narrow.text, name.text);
const field = fitTextTransformToContent(name, 120);
close(field.widthMm, narrow.transform.widthMm);
close(field.heightMm, narrow.transform.heightMm);
const wider = drag(narrow, 'e', 130, 0);
assert.deepEqual(layout(wider).lines, [name.text]);
assert.ok(wider.transform.heightMm < narrow.transform.heightMm);
close(drag(label, 'se', 80, 40).fontSize, 105);
const edited = { ...narrow, text: 'West Coast\n\nTeam', uppercase: true };
const editedBox = fitTextTransformToContent(edited);
close(editedBox.widthMm, 120);
assert.deepEqual(layout(edited).lines, ['WEST', 'COAST', '', 'TEAM']);
close(layout({ ...narrow, align: 'left' }).x, 3);
close(layout({ ...narrow, align: 'right' }).x, 117);
const long = { ...narrow, text: 'UnbrokenLongWord' };
assert.equal(layout(long).lines.join(''), long.text);
assert.ok(layout(long).blockWidthMm <= 114);
close(measureTextLayerBoxMm(narrow, 120).heightMm, narrow.transform.heightMm);
const rotated = { ...name, transform: { ...transform, rotationDeg: 90 } };
const turned = drag(rotated, 'e', 0, -40);
assert.deepEqual(layout(turned).lines, layout(narrow).lines);
fixedPoint(rotated.transform, -1, 0).forEach((v,i) => close(fixedPoint(turned.transform, -1, 0)[i], v));
const wrappedSvg = standalonePrintLayerSvg(narrow);
assert.equal((wrappedSvg.match(/<tspan /g) || []).length, 3);
assert.doesNotMatch(wrappedSvg, /<text[^>]*transform=/);
const painted = [];
drawTextLayer({
  save() {}, restore() {}, scale() {},
  fillText(...args) { painted.push(args); },
}, narrow, 480, narrow.transform.heightMm * 4);
const { lines, x, firstBaselineY, lineHeight } = layout(narrow);
assert.deepEqual(painted, lines.map((line,i) => [line, x, firstBaselineY + i * lineHeight]));

const rounded = { ...drag(photo, 'w', 40, 0), cornerRadius: 25 };
const svg = standalonePrintLayerSvg(rounded);
assert.ok(svg.includes('rx="20"') && svg.includes('x="-40"') && svg.includes('width="160"'));
const calls = [];
drawImageFrame({
  save() {}, restore() {}, beginPath() {}, clip() {}, scale() {},
  roundRect(...args) { calls.push(args); },
  drawImage(_, ...args) { calls.push(args); },
}, rounded, {}, 120, 80);
assert.deepEqual(calls[0], [0, 0, 120, 80, 20]);
calls[1].forEach((n, i) => close(n, [-40, 0, 160, 80][i]));
console.log('Selection checks passed: anchored resizing, flips, cropping, text width, SVG and canvas');
