// Places the boxes in ranks and leads the links around them. Pure data in, pure data out.
// x runs to the right, z towards the viewer, one unit is about the width of a hand on the clay table.

export const TILE = { w: 2.7, d: 2.6 };
const RANK = { LR: 4.7, TB: 4.7 }, GAP = { LR: 3.7, TB: 3.3 };      // rank to rank, and neighbour to neighbour

export function layout(graph, override) {
  const dir = override ?? graph.direction, across = dir === 'LR' || dir === 'RL', kind = across ? 'LR' : 'TB';
  const flip = dir === 'RL' || dir === 'BT' ? -1 : 1;
  const ids = graph.nodes.map((n) => n.id), group = new Map(graph.nodes.map((n) => [n.id, n.group]));

  // 1. Turn links that close a loop around, so that every link goes to a later rank.
  const out = new Map(ids.map((id) => [id, []]));
  graph.edges.forEach((e, i) => { if (e.from !== e.to) out.get(e.from).push(i); });
  const state = new Map(), back = new Set();
  const visit = (id) => {
    state.set(id, 1);
    for (const i of out.get(id)) { const to = graph.edges[i].to; if (state.get(to) === 1) back.add(i); else if (!state.has(to)) visit(to); }
    state.set(id, 2);
  };
  const entered = new Set(graph.edges.filter((e) => e.from !== e.to).map((e) => e.to));
  for (const id of [...ids.filter((x) => !entered.has(x)), ...ids]) if (!state.has(id)) visit(id);
  const links = graph.edges.map((e, i) => (e.from === e.to ? null : back.has(i) ? { i, a: e.to, b: e.from, rev: true } : { i, a: e.from, b: e.to, rev: false }));
  const real = links.filter(Boolean);

  // 2. Rank: as early as its sources allow, then boxes nothing leads to move next to what they feed.
  const rank = new Map(ids.map((id) => [id, 0]));
  for (let pass = 0, moved = true; moved && pass <= ids.length; pass++) {
    moved = false;
    for (const { a, b } of real) if (rank.get(b) < rank.get(a) + 1) { rank.set(b, rank.get(a) + 1); moved = true; }
  }
  for (const id of ids) {
    const to = real.filter((l) => l.a === id).map((l) => rank.get(l.b));
    if (to.length && !real.some((l) => l.b === id)) rank.set(id, Math.min(...to) - 1);
  }

  // 3. Rows, with a stand-in wherever a link passes a rank, so that the link gets a lane of its own.
  const rows = [], add = (r, cell) => { (rows[r] ??= []).push(cell); return cell; };
  const cells = new Map(ids.map((id) => [id, add(rank.get(id), { id, near: [] })]));
  for (let r = 0; r < rows.length; r++) rows[r] ??= [];
  for (const l of real) {
    l.lane = []; let prev = cells.get(l.a);
    for (let r = rank.get(l.a) + 1; r <= rank.get(l.b); r++) {
      const c = r === rank.get(l.b) ? cells.get(l.b) : add(r, { id: null, near: [], g: group.get(l.a) === group.get(l.b) ? group.get(l.a) : null });
      prev.near.push(c); c.near.push(prev);
      if (!c.id) l.lane.push(c);
      prev = c;
    }
  }
  const gof = (c) => (c.id ? group.get(c.id) : c.g) ?? null;
  const number = (row) => row.forEach((c, i) => { c.o = i - (row.length - 1) / 2; });
  rows.forEach((row, r) => { row.r = r; for (const c of row) c.r = r; number(row); });
  const mean = (a, f) => a.reduce((s, x) => s + f(x), 0) / a.length;
  const crossings = () => {
    let n = 0;
    for (const row of rows) {
      const s = row.flatMap((c) => c.near.filter((d) => d.r === c.r + 1).map((d) => [c.o, d.o]));
      for (let i = 0; i < s.length; i++) for (let j = 0; j < i; j++) if ((s[i][0] - s[j][0]) * (s[i][1] - s[j][1]) < 0) n++;
    }
    return n;
  };
  let best = { n: crossings(), rows: rows.map((r) => [...r]) };
  for (let sweep = 0; sweep < 12 && best.n; sweep++) {
    for (const row of sweep % 2 ? [...rows].reverse() : rows) {
      const side = sweep % 2 ? 1 : -1, want = new Map(row.map((c) => { const near = c.near.filter((d) => d.r === c.r + side); return [c, near.length ? mean(near, (d) => d.o) : c.o]; }));
      const pull = new Map(row.map((c) => { const g = gof(c); return [c, g ? mean(row.filter((d) => gof(d) === g), (d) => want.get(d)) : want.get(c)]; }));
      row.sort((p, q) => pull.get(p) - pull.get(q) || String(gof(p)).localeCompare(String(gof(q))) || want.get(p) - want.get(q));
      number(row);
    }
    const n = crossings();
    if (n < best.n) best = { n, rows: rows.map((r) => [...r]) };
  }
  best.rows.forEach((row, r) => { rows[r] = row; number(row); });

  // 4. Slide each row towards its neighbours, never closer than the gap.
  const gap = (c, d) => GAP[kind] * (c.id && d.id ? 1 : c.id || d.id ? 0.75 : 0.35) + (gof(c) !== gof(d) && c.id && d.id ? 1.1 : 0);
  for (const row of rows) row.forEach((c, i) => { c.p = i ? row[i - 1].p + gap(row[i - 1], c) : 0; });
  for (const row of rows) { const m = mean(row, (c) => c.p); for (const c of row) c.p -= m; }
  // Boxes of a group line up with each other first, so that their mat stays narrow.
  const kin = (c) => { const own = gof(c) ? c.near.filter((d) => gof(d) === gof(c)) : []; return own.length ? own : c.near; };
  for (let pass = 0; pass < 17; pass++) for (const row of pass % 2 ? [...rows].reverse() : rows) {
    const want = row.map((c) => (kin(c).length ? mean(kin(c), (d) => d.p) : c.p)), lo = [], hi = [];
    row.forEach((c, i) => { lo[i] = i ? Math.max(want[i], lo[i - 1] + gap(row[i - 1], c)) : want[i]; });
    for (let i = row.length - 1; i >= 0; i--) hi[i] = i < row.length - 1 ? Math.min(want[i], hi[i + 1] - gap(row[i], row[i + 1])) : want[i];
    row.forEach((c, i) => { c.p = (lo[i] + hi[i]) / 2; });
  }
  const boxes = [...cells.values()], half = (f) => (Math.min(...boxes.map(f)) + Math.max(...boxes.map(f))) / 2;
  const mp = half((c) => c.p), mr = half((c) => c.r);
  const point = (main, cross) => (across ? { x: main * flip, z: cross } : { x: cross, z: main * flip });
  const main = (c) => (c.r - mr) * RANK[kind], cross = (c) => c.p - mp;

  // 5. Links leave and enter side by side, in the order of where they go.
  const edge = (across ? TILE.w : TILE.d) / 2 + 0.12, room = (across ? TILE.d : TILE.w) / 2 - 0.3;
  for (const l of real) { const lane = [cells.get(l.a), ...l.lane, cells.get(l.b)]; l.first = lane[1]; l.last = lane.at(-2); }
  const port = (l, end) => {
    const same = real.filter((k) => k[end] === l[end]), other = end === 'a' ? 'first' : 'last';
    same.sort((p, q) => p[other].p - q[other].p || p.i - q.i);
    return (same.indexOf(l) - (same.length - 1) / 2) * Math.min(0.5, (2 * room) / Math.max(1, same.length - 1));
  };
  const edges = graph.edges.map((e, i) => {
    const l = links[i];
    if (!l) return { ...e, points: [] };
    const a = cells.get(l.a), b = cells.get(l.b), pa = cross(a) + port(l, 'a'), pb = cross(b) + port(l, 'b');
    const pts = [point(main(a) + edge, pa), point(main(a) + edge + 0.4, pa)];
    for (const c of l.lane) pts.push(point(main(c) - edge * 0.8, cross(c)), point(main(c) + edge * 0.8, cross(c)));
    pts.push(point(main(b) - edge - 0.4, pb), point(main(b) - edge, pb));
    return { ...e, points: l.rev ? pts.reverse() : pts };
  });
  const nodes = graph.nodes.map((n) => ({ ...n, ...point(main(cells.get(n.id)), cross(cells.get(n.id))) }));

  // 6. A mat under each group, with room for its name in front, when no other box or mat would end up on it.
  const laid = [];
  const groups = graph.groups.map((g) => {
    const mine = nodes.filter((n) => n.group === g.id);
    if (!mine.length) return null;
    const m = 0.35, box = { x0: Math.min(...mine.map((n) => n.x)) - TILE.w / 2 - m, x1: Math.max(...mine.map((n) => n.x)) + TILE.w / 2 + m, z0: Math.min(...mine.map((n) => n.z)) - TILE.d / 2 - m, z1: Math.max(...mine.map((n) => n.z)) + TILE.d / 2 + m + 0.6 };
    const clear = !nodes.some((n) => n.group !== g.id && n.x + TILE.w / 2 > box.x0 && n.x - TILE.w / 2 < box.x1 && n.z + TILE.d / 2 > box.z0 && n.z - TILE.d / 2 < box.z1);
    const free = clear && !laid.some((o) => o.x1 > box.x0 && o.x0 < box.x1 && o.z1 > box.z0 && o.z0 < box.z1);
    if (free) laid.push(box);
    return { ...g, ...box, clear: free };
  }).filter(Boolean);
  return { direction: dir, nodes, edges, groups };
}
