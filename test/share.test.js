import test from 'node:test';
import assert from 'node:assert/strict';
import { pack, unpack } from '../src/share.js';
import { EXAMPLES } from '../src/examples.js';
import { parse } from '../src/parse.js';

test('a diagram survives the link, also with other alphabets', async () => {
  const s = 'flowchart LR\n a[Kö → 注文 "x"] --> b';
  const code = await pack(s);
  assert.match(code, /^[\w-]+$/);
  assert.equal(await unpack(code), s);
});
test('a broken link is refused', async () => { await assert.rejects(unpack('not-a-diagram')); });
test('every example reads without warnings', () => {
  for (const [name, source] of Object.values(EXAMPLES)) assert.deepEqual(parse(source).warnings, [], name);
});
