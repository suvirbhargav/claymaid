// One level of a diagram: the top, or the inside of a closed group. Pure data in, pure data out.
// A closed group is one box on the table until somebody goes inside it. Its inside shows its own boxes, and the
// boxes outside that they are linked to, so that the flow still has a beginning and an end.

// A group and every group it lies in, innermost first.
function around(graph, id) {
  const by = new Map(graph.groups.map((g) => [g.id, g])), out = [];
  for (let g = by.get(id); g && !out.includes(g); g = by.get(g.parent)) out.push(g);
  return out;
}

// The closed groups that hold a box: the places somebody can go into.
export const rooms = (graph) => graph.groups.filter((g) => g.closed && graph.nodes.some((n) => around(graph, n.group).includes(g)));

// The level inside the closed group `inside`. When that is not one, the nearest closed group around it, or else the top.
export function level(graph, inside = null) {
  const all = rooms(graph), home = around(graph, inside).find((g) => all.includes(g)) ?? null, open = around(graph, home?.id);
  const tone = new Map(graph.groups.map((g, i) => [g.id, i]));
  const within = (n) => !home || around(graph, n.group).includes(home);
  // What stands on the table for a box: the outermost closed group around it that is not open here, or the box itself.
  const stand = (n) => around(graph, n.group).filter((g) => g.closed && !open.includes(g)).at(-1) ?? null;
  const shown = (n) => stand(n)?.id ?? n.id;
  const node = new Map(graph.nodes.map((n) => [n.id, n]));

  const edges = [], seen = new Set();
  for (const e of graph.edges) {
    const a = node.get(e.from), b = node.get(e.to), from = shown(a), to = shown(b);
    if (home && !within(a) && !within(b)) continue;                 // between two outsiders: not this group's business
    if (from === to && (a !== b || stand(a))) continue;             // inside one closed box
    const key = [from, to, e.step, e.label, e.style, e.hidden].join('|');
    if (!seen.has(key)) { seen.add(key); edges.push({ ...e, from, to }); }
  }
  // The steps that are left, counted again from 0.
  const order = [...new Set(edges.filter((e) => e.step >= 0).map((e) => e.step))].sort((a, b) => a - b);
  for (const e of edges) if (e.step >= 0) e.step = order.indexOf(e.step);

  const linked = new Set(edges.flatMap((e) => [e.from, e.to])), nodes = [], have = new Set();
  for (const n of graph.nodes) {
    const g = stand(n), id = shown(n);
    if (have.has(id) || !(within(n) || linked.has(id))) continue;
    have.add(id);
    nodes.push(g ? { id, label: g.label, shape: 'rect', group: g.parent ?? null, kind: g.kind, opens: true, tone: tone.get(g.id) }
      : { ...n, ...(n.group && { tone: tone.get(n.group) }) });
  }
  const groups = graph.groups.filter((g) => nodes.some((n) => n.group === g.id)).map((g) => ({ id: g.id, label: g.label, tone: tone.get(g.id) }));
  const path = open.filter((g) => g.closed).reverse().map((g) => ({ id: g.id, label: g.label }));
  return { title: home ? home.label : graph.title, direction: graph.direction, nodes, groups, edges, warnings: graph.warnings, inside: home?.id ?? null, path };
}

// The first level with more boxes than the table holds, as { label, count }; the label is null for the top.
export function crowded(graph, most) {
  for (const g of [null, ...rooms(graph)]) {
    const count = level(graph, g?.id).nodes.length;
    if (count > most) return { label: g ? g.label : null, count };
  }
  return null;
}
