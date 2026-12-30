import test from 'node:test';
import assert from 'node:assert/strict';
import { parse, MermaidError } from '../src/parse.js';
import { EXAMPLES } from '../src/examples.js';

const TWO = 'architecture-beta\nservice a(server)[A]\nservice b(server)[B]\n';
const links = (g) => g.edges.map((e) => `${e.from}>${e.to}${e.label ? ':' + e.label : ''}`);
const kinds = (g) => Object.fromEntries(g.nodes.map((n) => [n.id, n.kind]));
const fails = (source, line, re) => assert.throws(() => parse(source), (e) => e instanceof MermaidError && e.line === line && re.test(e.message));

test('reads services, groups, icons and links', () => {
  const g = parse(`architecture
    group api(cloud)[API]
    service db1(database)[DB1] in api
    service db2(database)[DB2] in api
    service db3(database)[DB3] in api
    service mcp(server)[MCP] in api
    db1:R --> L:mcp
    db2:R --> L:mcp
    db3:R --> L:mcp
    align column db1 db2 db3`);
  assert.equal(g.direction, 'LR');
  assert.deepEqual(g.groups, [{ id: 'api', label: 'API' }]);
  assert.deepEqual(g.nodes.map((n) => [n.id, n.label, n.group]), [['db1', 'DB1', 'api'], ['db2', 'DB2', 'api'], ['db3', 'DB3', 'api'], ['mcp', 'MCP', 'api']]);
  assert.deepEqual(kinds(g), { db1: 'database', db2: 'database', db3: 'database', mcp: 'service' });
  assert.deepEqual(links(g), ['db1>mcp', 'db2>mcp', 'db3>mcp']);
  assert.deepEqual(g.edges.map((e) => e.step), [0, 1, 2]);
  assert.deepEqual(g.warnings, []);
});
test('arrow heads decide which way a message travels', () => {
  const g = parse(TWO + 'a:R -- L:b\na:R --> L:b\na:R <-- L:b\na:R <--> L:b\na:R-->L:b');
  assert.deepEqual(links(g), ['a>b', 'a>b', 'b>a', 'a>b', 'a>b']);
  assert.deepEqual(g.edges.map((e) => [e.arrow, e.both]), [[false, false], [true, false], [true, false], [true, true], [true, false]]);
});
test('links can have a label and a group modifier', () => {
  const g = parse('architecture-beta\ngroup g(cloud)[G]\nservice a(server)[A] in g\nservice b(server)[B]\na{group}:R -[save order]-> L:b\na:R -[ask]- L:b');
  assert.deepEqual(links(g), ['a>b:save order', 'a>b:ask']);
});
test('the side most links leave from gives the direction', () => {
  for (const [side, to, direction] of [['R', 'L', 'LR'], ['L', 'R', 'RL'], ['B', 'T', 'TB'], ['T', 'B', 'BT']]) assert.equal(parse(`${TWO}a:${side} --> ${to}:b`).direction, direction);
  assert.equal(parse(TWO + 'a:L <-- R:b').direction, 'LR');
  assert.equal(parse(TWO).direction, 'LR');
});
test('icons pick the model, and the name helps when the icon says little', () => {
  const g = parse(`architecture-beta
service a(disk)[Orders]
service b(internet)[Anything]
service c(database)[Redis cache]
service d(server)[Login]
service e(logos:aws-lambda)[Orders]
service f(logos:aws-s3)[Orders]
service g(mdi:account)[Customer]
service h[Thing]
service i(cloud)
%% clay: h = robot`);
  assert.deepEqual(kinds(g), { a: 'bucket', b: 'cloud', c: 'cache', d: 'lock', e: 'service', f: 'bucket', g: 'person', h: 'robot', i: 'cloud' });
  assert.equal(g.nodes.at(-1).label, 'i');
});
test('a junction becomes a signpost', () => {
  const n = parse(TWO + 'junction midPoint\na:R -- L:midPoint\nmidPoint:R -- L:b').nodes.at(-1);
  assert.deepEqual([n.label, n.kind], ['Mid point', 'decision']);
});
test('reads the title, comments and nested groups', () => {
  const g = parse('architecture-beta\ntitle My system\naccTitle: x\naccDescr: y\n%% note\ngroup out(cloud)[Out]\ngroup inn(cloud)[In] in out\nservice a(server)[A] in inn');
  assert.equal(g.title, 'My system');
  assert.equal(g.nodes[0].group, 'inn');
});
test('mistakes name the line', () => {
  fails(TWO + 'a:R --> L:zed', 4, /zed/);
  fails(TWO + 'a --> b', 4, /a:R --> L:b/);
  fails('architecture-beta\nservice a(server)[A] in nowhere', 2, /nowhere/);
  fails('architecture-beta\ngroup g(cloud)[G]\nservice a(server)[A] in g\na:R --> L:g', 4, /group/);
  fails('architecture-beta\nservice a(server[A]', 2, /service/);
  fails('architecture-beta', 1, /service/);
  fails('sequenceDiagram\nA->>B: hi', 1, /architecture/);
});
test('every example reads without warnings', () => {
  for (const [name, source] of Object.values(EXAMPLES)) assert.deepEqual(parse(source).warnings, [], name);
  assert.ok(Object.values(EXAMPLES).some(([, s]) => s.startsWith('architecture')));
});
test('a group knows the group it lies in, and a closed one takes its model from its icon', () => {
  const g = parse('architecture-beta\ngroup out(cloud)[Out]\ngroup inn(database)[Inner] in out\nservice a(server)[A] in inn\n%% clay: inn = closed');
  assert.deepEqual(g.groups, [{ id: 'out', label: 'Out' }, { id: 'inn', label: 'Inner', parent: 'out', closed: true, kind: 'database' }]);
  assert.deepEqual(g.warnings, []);
});
