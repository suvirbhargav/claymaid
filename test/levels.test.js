import test from 'node:test';
import assert from 'node:assert/strict';
import { parse } from '../src/parse.js';
import { level, rooms, crowded } from '../src/levels.js';
import { layout } from '../src/layout.js';
import { EXAMPLES } from '../src/examples.js';

const links = (g) => g.edges.map((e) => `${e.step}:${e.from}>${e.to}${e.label ? ':' + e.label : ''}`);
const boxes = (g) => g.nodes.map((n) => n.id);
const box = (g, id) => g.nodes.find((n) => n.id === id);

const SHOP = `flowchart LR
  user[Customer] -->|order| web[Web shop]
  web -->|save| api
  subgraph back [Back end]
    api[Orders API] -->|store| db[(Orders)]
    db -->|changed| feed[[Change feed]]
  end
  feed -->|tell| mail[Email]
  user -->|ask| help[Help desk]
  %% clay: back = closed`;

const DEEP = `flowchart LR
  a --> b
  subgraph out [Outer]
    b --> c
    subgraph inn [Inner]
      c --> d
    end
    d --> e
  end
  e --> f
  %% clay: out = closed
  %% clay: inn = closed`;

test('at the top a closed group is one box that takes the links of its boxes', () => {
  const top = level(parse(SHOP));
  assert.deepEqual(boxes(top), ['user', 'web', 'back', 'mail', 'help']);
  assert.deepEqual(links(top), ['0:user>web:order', '1:web>back:save', '2:back>mail:tell', '3:user>help:ask']);
  assert.deepEqual([box(top, 'back').label, box(top, 'back').opens, box(top, 'back').group, box(top, 'back').kind], ['Back end', true, null, 'service']);
  assert.equal(box(top, 'web').opens, undefined);
  assert.deepEqual(top.groups, []);
  assert.deepEqual([top.inside, top.path, top.title], [null, [], '']);
});

test('inside a closed group are its boxes and the boxes they are linked to', () => {
  const inn = level(parse(SHOP), 'back');
  assert.deepEqual(boxes(inn), ['web', 'api', 'db', 'feed', 'mail']);
  assert.deepEqual(links(inn), ['0:web>api:save', '1:api>db:store', '2:db>feed:changed', '3:feed>mail:tell']);
  assert.deepEqual(inn.nodes.map((n) => n.group), [null, 'back', 'back', 'back', null]);
  assert.deepEqual(inn.groups.map((g) => [g.id, g.label]), [['back', 'Back end']]);
  assert.deepEqual([inn.inside, inn.path, inn.title], ['back', [{ id: 'back', label: 'Back end' }], 'Back end']);
});

test('a closed group inside another is a box there, and has an inside of its own', () => {
  const g = parse(DEEP);
  assert.deepEqual([boxes(level(g)), links(level(g))], [['a', 'out', 'f'], ['0:a>out', '1:out>f']]);
  const out = level(g, 'out');
  assert.deepEqual([boxes(out), links(out)], [['a', 'b', 'inn', 'e', 'f'], ['0:a>b', '1:b>inn', '2:inn>e', '3:e>f']]);
  assert.deepEqual([box(out, 'inn').label, box(out, 'inn').opens, box(out, 'inn').group], ['Inner', true, 'out']);
  const inn = level(g, 'inn');
  assert.deepEqual([boxes(inn), links(inn)], [['b', 'c', 'd', 'e'], ['0:b>c', '1:c>d', '2:d>e']]);
  assert.deepEqual(inn.nodes.map((n) => n.group), ['out', 'inn', 'inn', 'out']);
  assert.deepEqual(inn.path, [{ id: 'out', label: 'Outer' }, { id: 'inn', label: 'Inner' }]);
});

test('a neighbour that is a closed group stays one box', () => {
  const g = parse('flowchart LR\nsubgraph one\na --> b\nend\nsubgraph two\nc --> d\nend\nb --> c\nx --> a\n%% clay: one = closed\n%% clay: two = closed');
  const one = level(g, 'one');
  assert.deepEqual([boxes(one), links(one)], [['a', 'b', 'two', 'x'], ['0:a>b', '1:b>two', '2:x>a']]);
  assert.equal(box(one, 'two').opens, true);
});

test('links that come to the same thing are shown once, and links inside a closed box not at all', () => {
  const g = parse('flowchart LR\nsubgraph s\na\nb\nend\na & b --> x\na --> b\nb --> b\nx --> x\n%% clay: s = closed');
  assert.deepEqual(links(level(g)), ['0:s>x', '1:x>x']);
});

test('a name that is not a closed group gives the top', () => {
  const g = parse(SHOP), open = parse(SHOP.replace('%% clay: back = closed', ''));
  assert.deepEqual(boxes(level(g, 'nope')), boxes(level(g)));
  assert.deepEqual(boxes(level(open, 'back')), ['user', 'web', 'api', 'db', 'feed', 'mail', 'help']);
  assert.equal(level(open, 'back').inside, null);
});

test('a group that is closed no more leads to the nearest closed group around it', () => {
  const g = parse(DEEP.replace('%% clay: inn = closed', ''));
  assert.equal(level(g, 'inn').inside, 'out');
  assert.deepEqual(boxes(level(g, 'inn')), ['a', 'b', 'c', 'd', 'e', 'f']);
});

test('a group keeps its colour on every level', () => {
  const g = parse(DEEP), top = level(g), out = level(g, 'out'), inn = level(g, 'inn');
  const tone = box(top, 'out').tone;
  assert.equal(typeof tone, 'number');
  assert.deepEqual([out.groups.find((x) => x.id === 'out').tone, box(out, 'b').tone, box(inn, 'b').tone], [tone, tone, tone]);
  assert.notEqual(box(out, 'inn').tone, tone);
  assert.equal(box(out, 'inn').tone, box(inn, 'c').tone);
  assert.equal(box(top, 'a').tone, undefined);
});

test('a diagram without closed groups stays as it is', () => {
  for (const [id, [, text]] of Object.entries(EXAMPLES)) {
    const g = parse(text);
    if (g.groups.some((x) => x.closed)) continue;
    const top = level(g);
    assert.deepEqual([boxes(top), links(top), top.nodes.map((n) => n.group)], [boxes(g), links(g), g.nodes.map((n) => n.group)], id);
    assert.deepEqual([top.title, top.direction, top.warnings], [g.title, g.direction, g.warnings], id);
  }
});

test('rooms are the closed groups that hold a box', () => {
  assert.deepEqual(rooms(parse(DEEP)).map((g) => g.id), ['out', 'inn']);
  assert.deepEqual(rooms(parse('flowchart LR\nsubgraph empty\nend\na --> b\n%% clay: empty = closed')), []);
  assert.deepEqual(rooms(parse(SHOP.replace('%% clay: back = closed', ''))), []);
});

test('crowded names the first level that holds too many boxes', () => {
  const many = (n) => Array.from({ length: n }, (_, i) => `n${i}`).join('\n');
  assert.equal(crowded(parse(SHOP), 24), null);
  assert.deepEqual(crowded(parse(`flowchart LR\n${many(30)}`), 24), { label: null, count: 30 });
  assert.deepEqual(crowded(parse(`flowchart LR\nx --> n0\nsubgraph big [Big one]\n${many(30)}\nend\n%% clay: big = closed`), 24), { label: 'Big one', count: 31 });
  assert.equal(crowded(parse(`flowchart LR\nx --> n0\nsubgraph big [Big one]\n${many(20)}\nend\n%% clay: big = closed`), 24), null);
});

test('every level of every example fits the table and can be laid out', () => {
  for (const [id, [, text]] of Object.entries(EXAMPLES)) {
    const g = parse(text);
    assert.equal(crowded(g, 24), null, id);
    for (const where of [null, ...rooms(g).map((r) => r.id)]) {
      const v = level(g, where);
      assert.equal(layout(v).nodes.length, v.nodes.length, `${id}, ${where ?? 'top'}`);
    }
  }
});

test('the claymation example can be opened in nine places, one of them two levels down', () => {
  const g = parse(EXAMPLES.claymation[1]);
  assert.deepEqual(rooms(g).map((r) => r.id).sort(), ['doodle', 'film', 'kit', 'life', 'link', 'mend', 'paper', 'stage', 'wasm']);
  assert.deepEqual(level(g, 'wasm').path.map((p) => p.label), ['Clay kit', 'Wasm sculptor']);
  assert.deepEqual(g.warnings, []);
  for (const where of [null, ...rooms(g).map((r) => r.id)]) {
    const count = level(g, where).nodes.length;
    assert.ok(count <= 12, `${where ?? 'top'}: ${count} boxes read badly`);
  }
});
