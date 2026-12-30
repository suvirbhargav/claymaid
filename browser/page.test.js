// Opens the real page in the installed Chrome and checks what the unit tests cannot reach:
// the drawing, the buttons, the saved files and the share link. Run with: npm run test:browser
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const TINY = '---\ntitle: Tiny\n---\nflowchart LR\n  a[Web app] -->|hello| b[API]';
let server, browser, origin;

// The page is served from this folder on a free port, so the tests need no other server.
before(async () => {
  server = http.createServer(async (req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    try {
      const body = await readFile(join(ROOT, path === '/' ? 'index.html' : path));
      res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'text/html', 'cache-control': 'no-store' });
      res.end(body);
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => { await browser?.close(); server?.close(); });

// With reduced motion the page starts paused, before the first step, so every test starts from the same moment.
// prepare(page) runs before the page loads. uncaught collects every error that the page did not handle.
async function open(t, { url = '/', prepare } = {}) {
  const context = await browser.newContext({ viewport: { width: 1400, height: 800 }, reducedMotion: 'reduce' });
  t.after(() => context.close());
  const page = await context.newPage(), uncaught = [];
  page.on('pageerror', (e) => uncaught.push(e.message));
  await prepare?.(page);
  await page.goto(new URL(url, origin).href);
  await page.waitForSelector('body[data-ready]');
  return { page, uncaught };
}

// Waits until the element says what is expected, and shows what it says instead when it never does.
async function says(page, id, re) {
  await page.waitForFunction(([i, s]) => new RegExp(s).test(document.getElementById(i).textContent), [id, re.source], { timeout: 5000 }).catch(() => {});
  assert.match(await page.textContent(`#${id}`), re);
}
const step = (page) => page.evaluate(() => [...document.getElementById('dots').children].findIndex((b) => b.hasAttribute('aria-current')));
async function atStep(page, want) {
  await page.waitForFunction((w) => [...document.getElementById('dots').children].findIndex((b) => b.hasAttribute('aria-current')) === w, want, { timeout: 5000 }).catch(() => {});
  assert.equal(await step(page), want);
}
async function saved(page, button) {
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 90000 }), page.click(button)]);
  return { name: download.suggestedFilename(), bytes: await readFile(await download.path()) };
}
const disabled = (page, ids) => page.evaluate((list) => list.filter((id) => document.getElementById(id).disabled), ids);
const CONTROLS = ['prev', 'play', 'next', 'view', 'picture', 'video'];

test('the page draws the first example', async (t) => {
  const { page, uncaught } = await open(t);
  await says(page, 'note', /^8 boxes, 7 steps\.$/);
  assert.equal(await page.locator('#dots button').count(), 7);
  assert.equal(await page.inputValue('#examples'), 'shop');
  assert.deepEqual(uncaught, []);
});

test('a mistake names its line and the last picture stays', async (t) => {
  const { page, uncaught } = await open(t);
  await page.fill('#code', 'flowchart LR\nA[Web --> B');
  await says(page, 'note', /^Line 2: /);
  assert.equal(await page.getAttribute('#code', 'aria-invalid'), 'true');
  assert.equal(await page.locator('#dots button').count(), 7);
  await page.fill('#code', TINY);
  await says(page, 'note', /^2 boxes, 1 steps\.$/);
  assert.equal(await page.getAttribute('#code', 'aria-invalid'), 'false');
  assert.deepEqual(uncaught, []);
});

test('Previous and Next walk the steps and wrap around at both ends', async (t) => {
  const { page, uncaught } = await open(t);
  await says(page, 'note', /7 steps/);
  assert.equal(await step(page), -1, 'starts before the first step');
  await page.click('#prev'); await atStep(page, 6);
  await says(page, 'caption', /^Events → Stock service$/);
  await page.click('#next'); await atStep(page, 0);
  await says(page, 'caption', /^Customer → Web shop$/);
  await page.click('#next'); await atStep(page, 1);
  await page.click('#prev'); await atStep(page, 0);
  await page.click('#prev'); await atStep(page, 6);
  await page.click('#dots button:nth-child(3)'); await atStep(page, 2);
  assert.deepEqual(uncaught, []);
});

test('a share link holds the whole diagram', async (t) => {
  const { page, uncaught } = await open(t);
  await page.fill('#code', TINY);
  await says(page, 'note', /^2 boxes/);
  await page.click('#link');
  await page.waitForFunction(() => location.hash.startsWith('#m='));
  const other = await open(t, { url: page.url() });
  assert.equal(await other.page.inputValue('#code'), TINY);
  await says(other.page, 'note', /^2 boxes, 1 steps\.$/);
  assert.deepEqual([...uncaught, ...other.uncaught], []);
});

test('Save picture gives a PNG of the table', async (t) => {
  const { page, uncaught } = await open(t);
  await says(page, 'note', /^8 boxes/);
  const { name, bytes } = await saved(page, '#picture');
  assert.equal(name, 'claymaid.png');
  assert.equal(bytes.subarray(1, 4).toString(), 'PNG');
  assert.ok(bytes.length > 50000, `a drawn table is a big picture, this one is ${bytes.length} bytes`);
  assert.deepEqual(uncaught, []);
});

test('Save video gives an MP4 and hands the page back', async (t) => {
  const { page, uncaught } = await open(t);
  await page.fill('#code', TINY);
  await says(page, 'note', /^2 boxes/);
  const { name, bytes } = await saved(page, '#video');
  assert.equal(name, 'tiny.mp4');
  assert.equal(bytes.subarray(4, 8).toString(), 'ftyp');
  assert.ok(bytes.length > 20000, `the film is only ${bytes.length} bytes`);
  await says(page, 'note', /^Saved a 4 second video/);
  await says(page, 'video', /^Save video$/);
  assert.deepEqual(await disabled(page, CONTROLS), []);
  assert.deepEqual(uncaught, []);
});

test('a diagram that cannot be drawn says so, keeps the last one and recovers', async (t) => {
  // The layout is made to fail for any diagram with a box named "broken".
  const { page, uncaught } = await open(t, { prepare: (p) => p.route((url) => url.pathname.endsWith('/src/layout.js') && !url.search, (route) => route.fulfill({ contentType: 'text/javascript', body: `
    import * as real from './layout.js?real';
    export const TILE = real.TILE;
    export const layout = (graph, dir) => { if (graph.nodes.some((n) => n.id === 'broken')) throw new Error('made to fail'); return real.layout(graph, dir); };` })) });
  await says(page, 'note', /^8 boxes, 7 steps\.$/);
  await page.fill('#code', 'flowchart LR\nbroken --> b');
  await says(page, 'note', /could not be drawn.*made to fail/);
  assert.equal(await page.getAttribute('#code', 'aria-invalid'), 'true');
  assert.equal(await page.locator('#dots button').count(), 7, 'the last diagram that worked is still shown');
  await page.click('#next'); await atStep(page, 0);
  await says(page, 'caption', /^Customer → Web shop$/);
  await page.fill('#code', TINY);
  await says(page, 'note', /^2 boxes, 1 steps\.$/);
  assert.deepEqual(uncaught, []);
});

test('without WebGL the page says so and the controls are off', async (t) => {
  const { page, uncaught } = await open(t, { prepare: (p) => p.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return /webgl/.test(kind) ? null : get.call(this, kind, ...rest); };
  }) });
  await says(page, 'note', /cannot draw 3D/);
  assert.deepEqual(await disabled(page, CONTROLS), CONTROLS);
  await page.selectOption('#examples', 'photos');
  await page.fill('#code', TINY);
  await page.waitForTimeout(800);
  await says(page, 'note', /cannot draw 3D/);
  assert.deepEqual(uncaught, []);
});

const ROOM = 'flowchart LR\n  subgraph kit [Clay kit]\n    a[Shapes] -->|carve| b[Sculptor]\n  end\n  %% clay: kit = closed';
const DEEP = 'flowchart LR\n  user[Customer] -->|order| api\n  subgraph back [Back end]\n    api[Orders API] -->|store| db\n    subgraph data [Data store]\n      db[(Orders)] -->|copy| spare[(Spare copy)]\n    end\n  end\n  %% clay: back = closed\n  %% clay: data = closed';
// The middle of the table as the viewer sees it: a lone box stands there.
async function middle(page) {
  const table = await page.locator('#table').boundingBox(), caption = await page.locator('#caption').boundingBox();
  return [table.x + table.width / 2, (table.y + caption.y) / 2];
}

test('a click on a closed group shows its inside, a drag does not, and Back returns', async (t) => {
  const { page, uncaught } = await open(t);
  await page.fill('#code', ROOM);
  await says(page, 'note', /^1 boxes, 0 steps\. Click a framed box to look inside\.$/);
  assert.equal(await page.isVisible('#back'), false);
  const [x, y] = await middle(page);
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 90, y + 10, { steps: 5 }); await page.mouse.up();
  await page.waitForTimeout(400);
  await says(page, 'note', /^1 boxes, 0 steps\./);
  await page.click('#view');
  await page.mouse.click(x, y);
  await says(page, 'note', /^Inside Clay kit: 2 boxes, 1 steps\.$/);
  await says(page, 'here', /^Clay kit$/);
  assert.equal(await page.isVisible('#back'), true);
  await page.click('#next');
  await says(page, 'caption', /^Shapes → Sculptor: carve$/);
  assert.equal((await saved(page, '#picture')).name, 'clay-kit.png');
  await page.click('#back');
  await says(page, 'note', /^1 boxes, 0 steps\./);
  assert.equal(await page.isVisible('#back'), false);
  assert.deepEqual(uncaught, []);
});

test('the list of closed groups goes inside too, level by level, and a link opens on the same level', async (t) => {
  const { page, uncaught } = await open(t);
  assert.equal(await page.isVisible('#inside'), false, 'the first example has nothing to open');
  await page.fill('#code', DEEP);
  await says(page, 'note', /^2 boxes, 1 steps\. Click/);
  assert.deepEqual(await page.locator('#inside option').allTextContents(), ['Look inside…', 'Back end']);
  await page.selectOption('#inside', 'back');
  await says(page, 'note', /^Inside Back end: 3 boxes, 2 steps\. Click/);
  await page.selectOption('#inside', 'data');
  await says(page, 'note', /^Inside Data store: 3 boxes, 2 steps\.$/);
  await says(page, 'here', /^Back end › Data store$/);
  assert.equal(await page.isVisible('#inside'), false);
  await page.click('#link');
  await page.waitForFunction(() => location.hash.endsWith('&in=data'));
  const other = await open(t, { url: page.url() });
  assert.equal(await other.page.inputValue('#code'), DEEP);
  await says(other.page, 'note', /^Inside Data store: 3 boxes, 2 steps\.$/);
  await other.page.click('#back');
  await says(other.page, 'note', /^Inside Back end: 3 boxes/);
  await other.page.click('#back');
  await says(other.page, 'note', /^2 boxes, 1 steps\. Click/);
  // A group that is no longer closed cannot be stood in: the page goes back up to where it still can.
  await page.fill('#code', DEEP.replace('%% clay: data = closed', ''));
  await says(page, 'note', /^Inside Back end: 4 boxes, 3 steps\.$/);
  await page.fill('#code', DEEP.replace('%% clay: back = closed', '').replace('%% clay: data = closed', ''));
  await says(page, 'note', /^4 boxes, 3 steps\.$/);
  assert.deepEqual([...uncaught, ...other.uncaught], []);
});

test('the claymation example opens two levels down', async (t) => {
  const { page, uncaught } = await open(t);
  await page.selectOption('#examples', 'claymation');
  await says(page, 'note', /^11 boxes, 12 steps\. Click/);
  await page.selectOption('#inside', 'kit');
  await says(page, 'note', /^Inside Clay kit: \d+ boxes, \d+ steps\. Click/);
  await page.selectOption('#inside', 'wasm');
  await says(page, 'note', /^Inside Wasm sculptor: \d+ boxes, \d+ steps\.$/);
  await says(page, 'here', /^Clay kit › Wasm sculptor$/);
  await page.selectOption('#examples', 'shop');
  await says(page, 'note', /^8 boxes, 7 steps\.$/);
  assert.equal(await page.isVisible('#back'), false);
  assert.deepEqual(uncaught, []);
});

test('going inside while the text has a mistake keeps the mistake in view', async (t) => {
  const { page, uncaught } = await open(t);
  await page.fill('#code', DEEP);
  await says(page, 'note', /^2 boxes, 1 steps\. Click/);
  await page.fill('#code', `${DEEP}\n  x[Oops --> y`);
  await says(page, 'note', /^Line 11: /);
  await page.selectOption('#inside', 'back');
  await says(page, 'here', /^Back end$/);
  await page.waitForTimeout(300);
  await says(page, 'note', /^Line 11: /);
  assert.equal(await page.getAttribute('#code', 'aria-invalid'), 'true');
  await page.fill('#code', DEEP);
  await says(page, 'note', /^Inside Back end: 3 boxes, 2 steps\. Click/);
  assert.deepEqual(uncaught, []);
});
