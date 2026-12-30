// Reads Mermaid flowcharts and architecture diagrams into plain data. No drawing here, so it runs and is tested without a browser.

export class MermaidError extends Error {
  constructor(message, line = 1) { super(message); this.line = line; }
}

export const KINDS = ['service', 'person', 'screen', 'queue', 'database', 'cache', 'mailbox', 'clock', 'bank', 'cloud', 'bucket', 'lock', 'robot', 'decision'];

// The last telling word of a name decides: "User service" is a service, "Order database" a database.
const WORDS = {
  person: 'user users customer customers client person people actor admin visitor buyer driver team',
  screen: 'web website browser frontend ui app mobile phone page dashboard portal site spa storefront',
  queue: 'queue queues topic kafka rabbitmq stream bus broker sqs pubsub events',
  database: 'db database postgres postgresql mysql sql mongo mongodb dynamodb warehouse tables',
  cache: 'cache redis memcached',
  mailbox: 'email emails mail mailbox smtp sms notification notifications inbox',
  clock: 'cron timer clock schedule scheduler nightly daily',
  bank: 'bank payment payments stripe paypal billing',
  cloud: 'cloud cdn internet external saas',
  bucket: 'bucket s3 blob storage files file images photos',
  lock: 'auth login identity oauth sso firewall vault secrets',
  robot: 'ai llm gpt claude model agent bot assistant',
  service: 'api service server backend worker gateway handler function lambda',
};
const KIND_OF = new Map(Object.entries(WORDS).flatMap(([kind, words]) => words.split(' ').map((w) => [w, kind])));

const SHAPES = [
  ['(((', [')))'], 'circle'], ['((', ['))'], 'circle'], ['([', ['])'], 'stadium'], ['[[', [']]'], 'subroutine'], ['[(', [')]'], 'cylinder'],
  ['[/', ['/]', '\\]'], 'slanted'], ['[\\', ['\\]', '/]'], 'slanted'], ['[', [']'], 'rect'], ['(', [')'], 'round'],
  ['{{', ['}}'], 'hexagon'], ['{', ['}'], 'diamond'], ['>', [']'], 'flag'],
];
const NEW_SHAPES = { cyl: 'cylinder', cylinder: 'cylinder', db: 'cylinder', database: 'cylinder', diam: 'diamond', diamond: 'diamond', decision: 'diamond', subproc: 'subroutine', subprocess: 'subroutine', 'fr-rect': 'subroutine', das: 'subroutine', 'h-cyl': 'subroutine' };
const ID = /^[\p{L}\p{N}_]+(?:[-.][\p{L}\p{N}_]+)*/u;
const ENTITY = { quot: '”', amp: '&', lt: '<', gt: '>', nbsp: ' ' };

const clean = (s) => s.replace(/#(\w+);/g, (m, e) => ENTITY[e] ?? (/^\d+$/.test(e) && +e <= 0x10ffff ? String.fromCodePoint(+e) : m))
  .replace(/\s*(?:<br\s*\/?>|\\n)\s*/gi, '\n').replace(/<\/?[a-z][^>]*>/gi, '').replace(/^`|`$|\*\*/g, '').trim();

const words = (s) => s.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const last = (s) => words(s).map((w) => KIND_OF.get(w)).filter(Boolean).at(-1);

function kindOf(label, id, shape) {
  const named = last(label) ?? last(id);
  if (shape === 'diamond') return 'decision';
  if (shape === 'cylinder') return ['cache', 'bucket'].includes(named) ? named : 'database';
  if (shape === 'subroutine') return 'queue';
  return named ?? 'service';
}

// An icon such as "disk" or "logos:aws-s3" decides, unless it says little: "server" could be anything.
function kindOfIcon(icon, label, id) {
  if (icon === 'disk') return 'bucket';
  if (icon === 'database') return kindOf(label, id, 'cylinder');
  return (icon !== 'server' && last(icon)) || kindOf(label, id, 'rect');
}

// One line of an architecture diagram. The sides (:R, L:) only give the direction; the layout places the boxes itself.
const NAME = '[\\p{L}\\p{N}_]+(?:-[\\p{L}\\p{N}_]+)*';
const PART = new RegExp(`^(group|service|junction)\\s+(${NAME})\\s*(?:\\(([^()]*)\\)|"[^"]*")?\\s*(?:\\[\\s*(?:"([^"]*)"|([^\\]]*))\\s*\\])?(?:\\s*\\bin\\s+(${NAME}))?$`, 'u');
const WIRE = new RegExp(`^(${NAME})(?:\\{group\\})?\\s*:\\s*([TBLR])\\s*(<)?-(?:\\[\\s*(?:"([^"]*)"|([^\\]]*))\\s*\\])?-(>)?\\s*([TBLR])\\s*:\\s*(${NAME})(?:\\{group\\})?$`, 'u');
const FLOW = { R: 'LR', L: 'RL', B: 'TB', T: 'BT' };

function architecture(rows, nodes, groups, edges, icons, fail) {
  const inside = [], sides = { R: 0, L: 0, B: 0, T: 0 };
  let title = '';
  for (const [raw, no] of rows) {
    const s = raw.replace(/\s*%%.*$/, '').trim();
    if (!s || /^(align|accTitle|accDescr)\b/.test(s)) continue;
    const name = /^title\s+(.+)$/.exec(s), part = PART.exec(s), wire = WIRE.exec(s);
    if (name) title = clean(name[1]);
    else if (part) {
      const [, what, id, icon = '', quoted, plain, parent = null] = part, label = clean(quoted ?? plain ?? '') || id;
      if (parent) inside.push([parent, no]);
      if (what === 'group') { groups.push({ id, label, ...(parent && { parent }) }); icons.set(id, icon); }
      else if (what === 'service') nodes.set(id, { id, label, shape: 'rect', group: parent, kind: kindOfIcon(icon, label, id) });
      else { const w = words(id).join(' '); nodes.set(id, { id, label: w ? w[0].toUpperCase() + w.slice(1) : id, shape: 'rect', group: parent, kind: 'decision' }); }
    } else if (wire) {
      const [, l, lSide, into, quoted, plain, out, rSide, r] = wire, back = into && !out;
      sides[back ? rSide : lSide]++;
      edges.push({ from: back ? r : l, to: back ? l : r, label: clean(quoted ?? plain ?? ''), style: 'solid', arrow: Boolean(into || out), both: Boolean(into && out), hidden: false, step: edges.length, line: no });
    } else if (/^(group|service|junction)\b/.test(s)) fail(`I could not read "${s.slice(0, 40)}". It should look like: service db(database)[Orders] in api`, no);
    else fail(`I could not read "${s.slice(0, 40)}". A link looks like a:R --> L:b`, no);
  }
  for (const [id, no] of inside) if (!groups.some((g) => g.id === id)) fail(`There is no group named "${id}".`, no);
  for (const e of edges) for (const id of [e.from, e.to]) {
    if (nodes.has(id)) continue;
    fail(groups.some((g) => g.id === id) ? `"${id}" is a group. Links go between services.` : `There is no service named "${id}". Add: service ${id}(server)[${id}]`, e.line);
  }
  if (!nodes.size) fail('Add at least one service, such as: service api(server)[API]', 1);
  return { title, direction: FLOW[Object.keys(sides).reduce((a, b) => (sides[b] > sides[a] ? b : a))] };
}

// Semicolons end a statement, except inside quotes, brackets or an entity such as #quot;
function statements(line) {
  const out = []; let depth = 0, quoted = false, from = 0;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') quoted = !quoted;
    else if (!quoted && '[({'.includes(c)) depth++;
    else if (!quoted && '])}'.includes(c)) depth--;
    else if (c === ';' && !quoted && depth <= 0) { out.push(line.slice(from, i)); from = i + 1; }
  }
  return [...out, line.slice(from)].map((s) => s.trim()).filter(Boolean);
}

export function parse(source) {
  const nodes = new Map(), groups = [], edges = [], warnings = [], overrides = [], open = [], icons = new Map();
  let direction = null, title = '', step = 0, no = 0, rows = null;
  const fail = (message, line = no) => { throw new MermaidError(message, line); };
  const lines = String(source).replace(/\r/g, '').split('\n');

  const touch = (id) => {
    if (!nodes.has(id)) nodes.set(id, { id, label: id, shape: 'rect', group: null });
    const n = nodes.get(id);
    // The first subgraph that names a box owns it, but a subgraph inside that one takes it over, as in Mermaid.
    if (open.length && (!n.group || open.slice(0, -1).some((g) => g.id === n.group))) n.group = open.at(-1).id;
    return n;
  };

  function statement(text) {
    let s = text;
    const eat = (re) => { const m = re.exec(s); if (m) s = s.slice(m[0].length); return m; };
    const node = () => {
      eat(/^\s+/);
      const id = eat(ID)?.[0];
      if (!id) fail(s ? `I expected the name of a box here: "${s.slice(0, 24)}"` : 'This link does not lead anywhere. Add the box it goes to.');
      const n = touch(id), shape = SHAPES.find(([o]) => s.startsWith(o));
      if (shape) {
        const [o, closers, name] = shape;
        s = s.slice(o.length);
        const q = eat(/^\s*"([^"]*)"\s*/);
        const ends = closers.map((c) => [s.indexOf(c), c]).filter(([i]) => (q ? i === 0 : i >= 0)).sort((a, b) => a[0] - b[0]);
        if (!ends.length) fail(`"${id}" opens with ${o} but never closes. Add ${closers[0]}`);
        n.label = clean(q ? q[1] : s.slice(0, ends[0][0])) || id; n.shape = name;
        s = s.slice(ends[0][0] + ends[0][1].length);
      }
      const props = eat(/^@\{([^}]*)\}/);
      if (props) {
        const get = (k) => new RegExp(`\\b${k}\\s*:\\s*(?:"([^"]*)"|([^,}\\s]+))`).exec(props[1])?.slice(1).find((v) => v !== undefined);
        if (get('label')) n.label = clean(get('label'));
        if (get('shape')) n.shape = NEW_SHAPES[get('shape')] ?? 'rect';
      }
      eat(/^:::[\w-]+/);
      return id;
    };
    const list = () => { const ids = [node()]; while (eat(/^\s*&/)) ids.push(node()); return ids; };
    const link = () => {
      eat(/^\s+/); eat(/^[\w-]+@(?=<?[-=~])/);
      const style = (t) => (t[0] === '=' ? 'thick' : t.includes('.') ? 'dotted' : 'solid');
      if (eat(/^~{3,}/)) return { label: '', style: 'solid', arrow: false, both: false, hidden: true };
      let m = eat(/^(<)?(-{3,}|-{2,}(?=>|[xo][\s|])|={3,}|={2,}(?=>|[xo][\s|])|-\.+-)(>|[xo](?=[\s|]))?/), label = '';
      if (m) { const p = eat(/^\s*\|\s*(?:"([^"]*)"|([^|]*))\s*\|/); label = p ? p[1] ?? p[2] : ''; }
      else {
        const t = eat(/^(<)?--\s*(.+?)\s*(-{2,})(>|[xo](?=\s))?/) ?? eat(/^(<)?-\.\s*(.+?)\s*(\.+-)(>|[xo](?=\s))?/) ?? eat(/^(<)?==\s*(.+?)\s*(={2,})(>|[xo](?=\s))?/);
        if (!t) return null;
        label = t[2].replace(/^"|"$/g, ''); m = [t[0], t[1], t[3], t[4]];
      }
      return { label: clean(label), style: style(m[2]), arrow: Boolean(m[3]), both: Boolean(m[1]), hidden: false };
    };
    let from = list();
    while (s.trim()) {
      const l = link();
      if (!l) fail(`I could not read "${s.trim().slice(0, 24)}". A link looks like --> or -->|label|`);
      const to = list();
      for (const a of from) for (const b of to) edges.push({ from: a, to: b, ...l, step: l.hidden ? -1 : step, line: no });
      if (!l.hidden) step++;
      from = to;
    }
  }

  let i = 0;
  while (i < lines.length && !lines[i].trim()) i++;
  if (lines[i]?.trim() === '---') {
    const end = lines.findIndex((l, k) => k > i && l.trim() === '---');
    if (end < 0) fail('The front matter opens with --- but never closes.', i + 1);
    title = lines.slice(i, end).map((l) => /^\s*title:\s*(.+)$/.exec(l)?.[1]).find(Boolean)?.replace(/^["']|["']$/g, '') ?? '';
    i = end + 1;
  }
  for (; i < lines.length; i++) {
    no = i + 1;
    const line = lines[i].trim();
    // "%% clay: api = robot" picks a model or closes a group. Several names may share one line.
    const clay = /^%%\s*clay:\s*([^=]+?)\s*=\s*([\w-]+)/.exec(line);
    if (clay) { for (const id of clay[1].split(/[\s,]+/).filter(Boolean)) overrides.push([id, clay[2].toLowerCase(), no]); continue; }
    if (!line || line.startsWith('%%')) continue;
    const arch = !direction && !rows && /^architecture(?:-beta)?(?=\s|$)/.exec(line);
    if (arch) { rows = [[line.slice(arch[0].length), no]]; continue; }
    if (rows) { rows.push([line, no]); continue; }
    for (let s of statements(line)) {
      if (!direction) {
        const head = /^(?:flowchart|graph)(?:-elk)?(?:\s+(TB|TD|BT|LR|RL))?(?=\s|$)/.exec(s);
        if (!head) fail(`Only flowcharts and architecture diagrams work so far. Start with "flowchart LR" or "architecture-beta", not "${s.split(/\s/)[0]}".`);
        direction = (head[1] ?? 'TB').replace('TD', 'TB');
        s = s.slice(head[0].length).trim();
        if (!s) continue;
      }
      if (/^(classDef|class|style|linkStyle|click|direction|accTitle|accDescr)\b/.test(s)) continue;
      const sub = /^subgraph(?:\s+(.*))?$/.exec(s);
      if (sub) {
        const t = (sub[1] ?? '').trim(), m = /^([^\s[]+)\s*\[\s*"?(.*?)"?\s*\]$/.exec(t);
        const g = m ? { id: m[1], label: clean(m[2]) } : { id: t.replace(/^"|"$/g, '') || `group ${groups.length + 1}`, label: clean(t.replace(/^"|"$/g, '')) };
        if (open.length) g.parent = open.at(-1).id;
        groups.push(g); open.push({ ...g, line: no });
      } else if (s === 'end') { if (!open.pop()) fail('This "end" has no subgraph to close.'); }
      else statement(s);
    }
  }
  if (rows) {
    const read = architecture(rows, nodes, groups, edges, icons, fail);
    direction = read.direction; title ||= read.title;
  }
  if (!direction) fail('Start with a line such as "flowchart LR".', 1);
  if (open.length) fail(`The subgraph "${open[0].label}" needs an "end".`, open[0].line);

  // A link may name a whole subgraph. Clay messages need a box to go to, so they go to its first one.
  for (const g of groups) {
    if (!nodes.has(g.id)) continue;
    const first = [...nodes.values()].find((n) => n.group === g.id && n.id !== g.id);
    if (!first) continue;
    for (const e of edges) { if (e.from === g.id) e.from = first.id; if (e.to === g.id) e.to = first.id; }
    nodes.delete(g.id);
    warnings.push(`Links to the group "${g.label}" go to its first box, "${first.label}".`);
  }
  if (!nodes.size) fail('Add at least one box, such as: web[Web app] --> api[API]', 1);

  for (const n of nodes.values()) n.kind ??= kindOf(n.label, n.id, n.shape);
  // "closed" turns a group into one box that can be opened. It is read first, since a closed group may have a model.
  const group = (id) => groups.find((g) => g.id === id);
  for (const [id, kind, line] of overrides) {
    if (kind !== 'closed') continue;
    if (group(id)) group(id).closed = true;
    else warnings.push(nodes.has(id) ? `Line ${line}: "${id}" is a box. Only a group, a subgraph, can be closed.` : `Line ${line}: there is no group named "${id}".`);
  }
  for (const [id, kind, line] of overrides) {
    if (kind === 'closed') continue;
    if (!nodes.has(id) && !group(id)) warnings.push(`Line ${line}: there is no box named "${id}".`);
    else if (!KINDS.includes(kind)) warnings.push(`Line ${line}: "${kind}" is not a clay model. Pick one of: ${KINDS.join(', ')}.`);
    else if (nodes.has(id)) nodes.get(id).kind = kind;
    else if (group(id).closed) group(id).kind = kind;
    else warnings.push(`Line ${line}: "${id}" is a group. It gets a model once it is one box: %% clay: ${id} = closed`);
  }
  for (const g of groups) if (g.closed) g.kind ??= kindOfIcon(icons.get(g.id) ?? '', g.label, g.id);
  return { title, direction, nodes: [...nodes.values()], groups, edges, warnings };
}
