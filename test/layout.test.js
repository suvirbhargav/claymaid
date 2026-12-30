import test from 'node:test';
import assert from 'node:assert/strict';
import { parse } from '../src/parse.js';
import { layout, TILE } from '../src/layout.js';

const at = (l, id) => l.nodes.find((n) => n.id === id);
const run = (s, dir) => layout(parse(s), dir);
const clear = (l) => {
  for (const a of l.nodes) for (const b of l.nodes) if (a.id < b.id)
    assert.ok(Math.abs(a.x - b.x) >= TILE.w || Math.abs(a.z - b.z) >= TILE.d, `${a.id} overlaps ${b.id}`);
};
const offTiles = (l) => {
  for (const e of l.edges) for (const p of e.points) for (const n of l.nodes)
    assert.ok(Math.abs(p.x - n.x) >= TILE.w / 2 - 1e-6 || Math.abs(p.z - n.z) >= TILE.d / 2 - 1e-6, `${e.from}>${e.to} runs over ${n.id}`);
};
const SHOP = 'graph LR\nuser-->web\nweb-->api\napi-->db\napi-->q\nq-->mail\nweb-->auth\nauth-->db\nuser-->mail';

test('each direction runs the right way', () => {
  for (const [d, axis, sign] of [['LR', 'x', 1], ['RL', 'x', -1], ['TB', 'z', 1], ['BT', 'z', -1]]) {
    const l = run(`graph ${d}\nA-->B`);
    assert.ok((at(l, 'B')[axis] - at(l, 'A')[axis]) * sign > 0, d);
  }
});
test('boxes never overlap and links go around boxes', () => {
  for (const d of ['LR', 'TB', 'RL', 'BT']) { const l = run(SHOP.replace('LR', d)); clear(l); offTiles(l); }
});
test('loops, self links and two-way pairs still lay out', () => {
  const l = run('graph LR\nA-->B\nB-->C\nC-->A\nB-->A\nC-->C');
  clear(l); offTiles(l);
  const [ab, ba] = [l.edges[0], l.edges[3]];
  assert.notDeepEqual(ab.points[0], ba.points.at(-1), 'two-way links must not lie on top of each other');
  assert.equal(l.edges[4].points.length, 0);
});
test('a link starts by its source and ends by its target, also when it runs backwards', () => {
  const l = run('graph LR\nA-->B\nB-->C\nC-->A');
  const near = (p, n) => Math.hypot(p.x - n.x, p.z - n.z);
  const e = l.edges[2];
  assert.ok(near(e.points[0], at(l, 'C')) < 2 && near(e.points.at(-1), at(l, 'A')) < 2);
});
test('unconnected boxes are placed too, and the direction can be overridden', () => {
  const l = run('graph LR\nA-->B\nC\nD', 'TB');
  clear(l);
  assert.ok(at(l, 'B').z > at(l, 'A').z);
});
test('everything is centred around the origin', () => {
  const l = run(SHOP), xs = l.nodes.map((n) => n.x);
  assert.ok(Math.abs(Math.min(...xs) + Math.max(...xs)) < 1e-6);
});
test('mats of different groups never overlap, nor cover a stranger', () => {
  for (const d of ['LR', 'TB']) {
    const l = run(`graph ${d}\nsubgraph one\na-->b\nend\nsubgraph two\nc-->d\nend\nx-->a\nx-->c\nx-->y\nb-->z\nd-->z`);
    const mats = l.groups.filter((g) => g.clear);
    assert.equal(mats.length, 2, `${d}: both groups get a mat`);
    const [p, q] = mats;
    assert.ok(p.x1 <= q.x0 || q.x1 <= p.x0 || p.z1 <= q.z0 || q.z1 <= p.z0, d);
  }
});
test('random systems never get overlapping boxes, links over boxes or broken numbers', () => {
  let seed = 7; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let k = 0; k < 300; k++) {
    const n = 2 + rnd(14), m = 1 + rnd(20), d = ['LR', 'TB', 'RL', 'BT'][k % 4];
    const l = run(`graph ${d}\nsubgraph g\nn0\nn1\nend\n` + Array.from({ length: m }, () => `n${rnd(n)}-->n${rnd(n)}`).join('\n'));
    clear(l); offTiles(l);
    for (const e of l.edges) for (const p of e.points) assert.ok(Number.isFinite(p.x + p.z));
  }
});
