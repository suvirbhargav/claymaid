import test from 'node:test';
import assert from 'node:assert/strict';
import { fileName } from '../src/film.js';

test('files are named after the diagram', () => {
  assert.equal(fileName('My Nice/System v2', 'mp4'), 'my-nice-system-v2.mp4');
  assert.equal(fileName('Köp & sälj', 'png'), 'kop-salj.png');
  assert.equal(fileName('', 'mp4'), 'claymaid.mp4');
  assert.equal(fileName('../..', 'mp4'), 'claymaid.mp4');
});
