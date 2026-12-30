import { parse, MermaidError } from './parse.js';
import { layout } from './layout.js';
import { level, crowded } from './levels.js';
import { createTable, FPS } from './scene.js';
import { film, canFilm, fileName } from './film.js';
import { EXAMPLES } from './examples.js';
import { pack, unpack } from './share.js';

const $ = (id) => document.getElementById(id);
const code = $('code'), note = $('note'), canvas = $('table'), dots = $('dots'), MOST = 24, COMFY = 12;
let redo = false, table = null, live = null, graph = null, view = null, inside = null, wrong = false, t = 0, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches, shown = -2, tall = null, filming = null, last = 0, timer = 0;

const say = (text, bad = false) => { note.textContent = text; note.classList.toggle('bad', bad); code.setAttribute('aria-invalid', bad); };
// The buttons under the table need a drawn table, so they stay off until there is one.
const controls = ['prev', 'play', 'next', 'view', 'picture', 'video', 'back', 'inside'].map($);
const allow = (on) => { for (const b of controls) b.disabled = !on; };
allow(false);
const setPlaying = (on) => { playing = on; $('play').textContent = on ? 'Pause' : 'Play'; };

const flat = (s) => s.replace(/\n/g, ' ');
const words = (s) => (live.steps[s] ? [...new Set(live.steps[s].map((l) => `${l.from} ${l.both ? '↔' : '→'} ${l.to}${l.label ? `: ${l.label}` : ''}`))].join('   ·   ') : flat(view.title));
function caption(s) {
  shown = s;
  $('caption').textContent = words(s) || '\u00a0';
  [...dots.children].forEach((b, i) => (i === s ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
}

function build() {
  // A wide diagram is unreadable on a tall screen, so it runs downwards there.
  tall = canvas.clientWidth < canvas.clientHeight * 0.9;
  // The table shows one level: the top, or the inside of the closed group that the viewer went into.
  view = level(graph, inside); inside = view.inside;
  // Where the viewer stands and what opens from here. This comes first: the table is fitted under it.
  const doors = view.nodes.filter((n) => n.opens), ask = new Option('Look inside…', '', true, true);
  ask.disabled = ask.hidden = true;
  $('inside').replaceChildren(ask, ...doors.map((n) => new Option(flat(n.label), n.id)));
  $('inside').hidden = !doors.length; $('back').hidden = !inside;
  $('here').textContent = view.path.map((p) => flat(p.label)).join(' › ');
  const dir = tall ? { LR: 'TB', RL: 'BT' }[view.direction] : null;
  live = table.show(layout(view, dir ?? undefined));
  dots.replaceChildren(...live.steps.map((step, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.title = step.map((l) => `${l.from} to ${l.to}`).join(', '); b.setAttribute('aria-label', `Step ${i + 1}: ${b.title}`);
    b.addEventListener('click', () => { t = live.startOf(i); });
    return b;
  }));
  t = Math.min(t, live.seconds - 0.01); caption(live.stepAt(t));
}

function report() {
  const warn = [...graph.warnings];
  if (view.nodes.length > COMFY) warn.push(`${view.nodes.length} boxes get small. Up to ${COMFY} reads best.`);
  say(warn.join(' ') || `${inside ? `Inside ${flat(view.title)}: ` : ''}${view.nodes.length} boxes, ${live.steps.length} steps.${view.nodes.some((n) => n.opens) ? ' Click a framed box to look inside.' : ''}`);
}

// restart begins at the first step of the top level, or of the level that go names.
function update({ restart = false, go = null } = {}) {
  if (!table) return;
  if (filming) { filming.abort(); redo ||= true; if (restart) { t = 0; inside = go; } return; }
  const was = graph, stood = inside;
  try {
    const next = parse(code.value), full = crowded(next, MOST);
    if (full) throw new MermaidError(full.label === null ? `That is ${full.count} boxes. The clay table holds ${MOST}. Try one part of the system.` : `"${flat(full.label)}" shows ${full.count} boxes when it is opened. The clay table holds ${MOST}. Close a group inside it.`, 1);
    if (restart) { t = 0; inside = go; }
    graph = next; build();
  } catch (e) {
    wrong = true;
    if (e instanceof MermaidError) { say(`Line ${e.line}: ${e.message}`, true); return; }
    // A fault in this page, not in the diagram. Say so and put back the last diagram that worked, so that no half-built table is left.
    console.error(e);
    inside = stood;
    if (graph !== was) { graph = was; if (was) build(); }
    say(`This diagram could not be drawn: ${e.message}`, true);
    return;
  }
  wrong = false; allow(true); report();
}

// Go inside a closed group, or back out. The table is laid again for that level and starts from its first step.
function enter(id) {
  if (filming || !graph) return;
  const from = document.activeElement;
  inside = id; t = 0; build();
  // A mistake in the text is still there, and so is what the note says about it.
  if (!wrong) report();
  if (from?.hidden) (inside ? $('back') : $('inside')).focus();
}

function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (live && !filming) {
    if (playing) t = (t + dt) % live.seconds;
    const s = live.stepAt(t);
    if (s !== shown) caption(s);
    table.draw(t);
  }
  requestAnimationFrame(loop);
}

const flash = (button, text) => { const was = button.dataset.label ??= button.textContent; button.textContent = text; setTimeout(() => { button.textContent = was; }, 1800); };
const jump = (by) => { if (live.steps.length) { setPlaying(false); t = live.startOf(live.stepFrom(t, by)) + 1.0; } };

for (const [label, real] of [['Made up', false], ['Real, from GitHub', true]]) {
  const group = document.createElement('optgroup'); group.label = label;
  for (const [id, [name, , isReal = false]] of Object.entries(EXAMPLES)) if (isReal === real) group.append(new Option(name, id));
  $('examples').append(group);
}
$('examples').addEventListener('change', (e) => { if (EXAMPLES[e.target.value]) { code.value = EXAMPLES[e.target.value][1]; history.replaceState(null, '', location.pathname); update({ restart: true }); } });
code.addEventListener('input', () => { $('examples').value = ''; clearTimeout(timer); timer = setTimeout(update, 500); });
$('play').addEventListener('click', () => setPlaying(!playing));
$('prev').addEventListener('click', () => jump(-1));
$('next').addEventListener('click', () => jump(1));
$('view').addEventListener('click', () => table.fit());
$('back').addEventListener('click', () => enter(view.path.at(-2)?.id ?? null));
$('inside').addEventListener('change', (e) => { if (e.target.value) enter(e.target.value); });
$('link').addEventListener('click', async (e) => {
  const button = e.currentTarget, url = new URL(location.href);
  url.hash = `m=${await pack(code.value)}${inside ? `&in=${encodeURIComponent(inside)}` : ''}`; history.replaceState(null, '', url);
  try { await navigator.clipboard.writeText(url.href); flash(button, 'Copied'); } catch { flash(button, 'Copy it from the address bar'); }
});
const save = (blob, ext) => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fileName(view.title, ext); a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
};
$('picture').addEventListener('click', async () => save(await table.picture(), 'png'));

// The caption is page text, so the film gets its own copy, in a size that fits on one line.
function subtitle(ctx, text, width, y) {
  let size = 44;
  const font = () => { ctx.font = `700 ${size}px ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif`; };
  for (font(); size > 22 && ctx.measureText(text).width > width - 80; size -= 2) font();
  font(); ctx.fillStyle = '#3a2230'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, width / 2, y, width - 60);
}
$('video').addEventListener('click', async () => {
  if (filming) { filming.abort(); return; }
  if (!canFilm()) { say('This browser cannot make videos. A recent Chrome, Edge, Safari or desktop Firefox can.', true); return; }
  const button = $('video'), job = new AbortController(), before = note.textContent, others = controls.filter((b) => b !== button);
  const [width, height] = tall ? [1080, 1920] : [1920, 1080];
  filming = job; for (const b of others) b.disabled = true;
  const camera = table.startFilm(width, height, 130);
  let message = before, bad = false;
  try {
    const blob = await film({ width, height, fps: FPS, seconds: live.seconds, signal: job.signal,
      draw: (ctx, at) => { ctx.drawImage(camera.draw(at), 0, 0, width, height); subtitle(ctx, words(live.stepAt(at)), width, height - 70); },
      progress: (p) => { button.textContent = `Cancel ${Math.round(p * 100)}%`; } });
    if (blob) { save(blob, 'mp4'); message = `Saved a ${Math.round(live.seconds)} second video, ${(blob.size / 1e6).toFixed(1)} MB.`; }
  } catch (e) { message = `The video did not work out: ${e.message}`; bad = true; }
  camera.stop(); filming = null; button.textContent = 'Save video';
  for (const b of others) b.disabled = false;
  if (!job.signal.aborted) say(message, bad);
  if (redo) { redo = false; update(); }
});

// A link holds the diagram and, after "&in=", the closed group that its sender stood in.
async function fromLink() {
  const m = /^#m=([\w-]+)(?:&in=([^&]*))?$/.exec(location.hash);
  if (!m) return null;
  let go = null;
  try { go = m[2] ? decodeURIComponent(m[2]) : null; } catch { /* a mangled name opens the top */ }
  try { code.value = await unpack(m[1]); $('examples').value = ''; return { go }; } catch { return null; }
}
addEventListener('hashchange', async () => { const link = await fromLink(); if (link) update({ restart: true, ...link }); });

const link = await fromLink();
if (!link) { code.value = EXAMPLES.shop[1]; $('examples').value = 'shop'; }
const covered = () => canvas.getBoundingClientRect().bottom - $('caption').getBoundingClientRect().top + 8;
const headed = () => ($('back').hidden && $('inside').hidden ? 0 : $('here').parentElement.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top + 6);
try { table = createTable(canvas, covered, headed); } catch { say('This browser cannot draw 3D (WebGL is off), so there is no clay to show.', true); }
if (table) {
  setPlaying(playing); table.resize(); update({ restart: true, ...link });
  // A click on a closed group goes inside it. A drag turns the table, so it is no click.
  let press = null;
  canvas.addEventListener('pointerdown', (e) => { press = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', (e) => {
    const still = press && Math.hypot(e.clientX - press[0], e.clientY - press[1]) < 6; press = null;
    const id = still ? table.pick(e.clientX, e.clientY) : null;
    if (id) enter(id);
  });
  canvas.addEventListener('pointermove', (e) => { if (!press) canvas.style.cursor = !filming && table.pick(e.clientX, e.clientY) ? 'pointer' : ''; });
  new ResizeObserver(() => { table.resize(); if (!filming && graph && tall !== canvas.clientWidth < canvas.clientHeight * 0.9) build(); }).observe(canvas);
  requestAnimationFrame(loop);
}
document.body.dataset.ready = 'true';
