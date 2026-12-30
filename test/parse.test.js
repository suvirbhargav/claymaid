import test from 'node:test';
import assert from 'node:assert/strict';
import { parse } from '../src/parse.js';

const edges = (g) => g.edges.map((e) => `${e.from}>${e.to}${e.label ? ':' + e.label : ''}`);
const node = (g, id) => g.nodes.find((n) => n.id === id);

test('reads direction, nodes, shapes and labels', () => {
  const g = parse('flowchart LR\n user[User] --> web(Web app)\n web --> db[(Orders DB)]\n q[[Jobs]]\n d{Paid?}');
  assert.equal(g.direction, 'LR');
  assert.deepEqual(g.nodes.map((n) => [n.id, n.label, n.shape]), [
    ['user', 'User', 'rect'], ['web', 'Web app', 'round'], ['db', 'Orders DB', 'cylinder'], ['q', 'Jobs', 'subroutine'], ['d', 'Paid?', 'diamond']]);
  assert.deepEqual(edges(g), ['user>web', 'web>db']);
});
test('TD and a missing direction mean top to bottom', () => {
  assert.equal(parse('graph TD\nA-->B').direction, 'TB');
  assert.equal(parse('graph\nA-->B').direction, 'TB');
});
test('reads every way to label a link', () => {
  const g = parse('graph LR\nA -->|one| B\nA -- two words --> B\nA -. three .-> B\nA == four ==> B\nA --> |"five (x)"| B');
  assert.deepEqual(g.edges.map((e) => e.label), ['one', 'two words', 'three', 'four', 'five (x)']);
  assert.deepEqual(g.edges.map((e) => e.style), ['solid', 'solid', 'dotted', 'thick', 'solid']);
});
test('reads link heads and lengths', () => {
  const g = parse('graph LR\nA --- B\nA ----> B\nA <--> B\nA -.- B\nA --x B\nA ~~~ B');
  assert.deepEqual(g.edges.map((e) => [e.arrow, e.both, e.hidden]), [
    [false, false, false], [true, false, false], [true, true, false], [false, false, false], [true, false, false], [false, false, true]]);
});
test('chains and & fan out, and links written together share a step', () => {
  const g = parse('graph LR\nA --> B & C --> D');
  assert.deepEqual(edges(g), ['A>B', 'A>C', 'B>D', 'C>D']);
  assert.deepEqual(g.edges.map((e) => e.step), [0, 0, 1, 1]);
});
test('a hyphen or dot can be part of an id, without spaces around links', () => {
  assert.deepEqual(edges(parse('graph LR\nmy-api-->order.db\nA---B;B-->C')), ['my-api>order.db', 'A>B', 'B>C']);
});
test('subgraphs own the nodes named in them', () => {
  const g = parse('graph LR\nsubgraph be [Back end]\ndirection TB\napi --> db\nend\nweb --> api');
  assert.deepEqual(g.groups, [{ id: 'be', label: 'Back end' }]);
  assert.deepEqual(g.nodes.map((n) => [n.id, n.group]), [['api', 'be'], ['db', 'be'], ['web', null]]);
});
test('a link to a subgraph goes to its first box, with a warning', () => {
  const g = parse('graph LR\nweb --> be\nsubgraph be\napi --> db\nend');
  assert.deepEqual(edges(g), ['web>api', 'api>db']);
  assert.equal(g.nodes.some((n) => n.id === 'be'), false);
  assert.equal(g.warnings.length, 1);
});
test('skips comments, styling, front matter and line breaks', () => {
  const g = parse('---\ntitle: Shop\n---\n%%{init: {"theme":"dark"}}%%\ngraph LR\n%% note\nclassDef x fill:#fff\nA["Web<br/>app"]:::x --> B\nstyle A fill:#f9f\nlinkStyle 0 stroke:red\nclick A "https://a.b"');
  assert.equal(g.title, 'Shop');
  assert.equal(node(g, 'A').label, 'Web\napp');
  assert.deepEqual(edges(g), ['A>B']);
});
test('new shape syntax', () => {
  const g = parse('graph LR\nA@{ shape: cyl, label: "Users" } --> B');
  assert.deepEqual([node(g, 'A').label, node(g, 'A').shape], ['Users', 'cylinder']);
});
test('picks the model from the shape and the last telling word', () => {
  const kinds = (s) => parse('graph LR\n' + s).nodes.map((n) => n.kind);
  assert.deepEqual(kinds('a[User]\nb[User service]\nc[(Anything)]\nd[[Anything]]\ne[Payment API]\nf[Redis cache]\ng[OrderDatabase]\nh{ok?}\ni[Something]\nj[(Redis)]'),
    ['person', 'service', 'database', 'queue', 'service', 'cache', 'database', 'decision', 'service', 'cache']);
});
test('a clay comment overrides the model, and a wrong one is reported', () => {
  const g = parse('graph LR\n%% clay: api = robot\n%% clay: api = dragon\n%% clay: nope = robot\napi --> db');
  assert.equal(node(g, 'api').kind, 'robot');
  assert.equal(g.warnings.length, 2);
});
test('errors say which line and what to do', () => {
  assert.throws(() => parse('sequenceDiagram\nA->>B: hi'), /flowchart/);
  assert.throws(() => parse(''), /flowchart/);
  assert.throws(() => parse('graph LR\nA[Web --> B'), (e) => e.line === 2 && /\]/.test(e.message));
  assert.throws(() => parse('graph LR\nA --> B\nA -->'), (e) => e.line === 3);
  assert.throws(() => parse('graph LR\nA ->> B'), (e) => e.line === 2);
  assert.throws(() => parse('graph LR\nsubgraph x\nA-->B'), /end/);
  assert.throws(() => parse('graph LR'), /box/);
});
test('a subgraph inside another knows it, and the innermost subgraph that names a box owns it', () => {
  const g = parse('graph LR\nsubgraph out\na --> b\nsubgraph inn\nb --> c\nend\nc --> a\nend\nsubgraph other\na --> z\nend');
  assert.deepEqual(g.groups, [{ id: 'out', label: 'out' }, { id: 'inn', label: 'inn', parent: 'out' }, { id: 'other', label: 'other' }]);
  assert.deepEqual(g.nodes.map((n) => [n.id, n.group]), [['a', 'out'], ['b', 'inn'], ['c', 'inn'], ['z', 'other']]);
});
test('a clay comment closes a group, which then has a model of its own', () => {
  const g = parse('graph LR\nweb --> api\nsubgraph be [Order database]\napi --> db\nend\nsubgraph fe [Front]\nweb\nend\n%% clay: be = closed\n%% clay: fe = robot\n%% clay: fe = closed');
  assert.deepEqual(g.groups, [{ id: 'be', label: 'Order database', closed: true, kind: 'database' }, { id: 'fe', label: 'Front', closed: true, kind: 'robot' }]);
  assert.deepEqual(g.warnings, []);
});
test('closing a box, or giving a model to an open group, is reported', () => {
  const g = parse('graph LR\nsubgraph be\napi --> db\nend\n%% clay: api = closed\n%% clay: nope = closed\n%% clay: be = robot');
  assert.equal(g.groups[0].closed, undefined);
  assert.equal(g.warnings.length, 3);
  assert.match(g.warnings[0], /^Line 5: "api" is a box/);
  assert.match(g.warnings[1], /^Line 6: there is no group named "nope"/);
  assert.match(g.warnings[2], /^Line 7: "be" is a group.*closed/);
});
test('several names share one model or are closed together', () => {
  const g = parse('graph LR\nsubgraph one\na\nend\nsubgraph two\nb\nend\nc --> d\n%% clay: one two = closed\n%% clay: c, d = robot');
  assert.deepEqual(g.groups.map((x) => x.closed), [true, true]);
  assert.deepEqual([node(g, 'c').kind, node(g, 'd').kind], ['robot', 'robot']);
  assert.deepEqual(g.warnings, []);
});
