import test from 'node:test';
import assert from 'node:assert/strict';
import { timeline, STEP, LEAD, TAIL } from '../src/timeline.js';

const five = timeline(5), inStep = (s) => five.startOf(s) + 1, lead = LEAD / 2, pause = five.seconds - TAIL / 2;

test('the loop is a lead, the steps and a pause', () => {
  assert.equal(five.seconds, LEAD + 5 * STEP + TAIL);
  assert.equal(timeline(0).seconds, LEAD + TAIL);
  assert.equal(five.startOf(0), LEAD);
  assert.equal(five.startOf(3), LEAD + 3 * STEP);
});
test('every moment belongs to a step, to the lead (-1) or to the pause (the count)', () => {
  assert.equal(five.stepAt(0), -1);
  assert.equal(five.stepAt(lead), -1);
  for (let s = 0; s < 5; s++) {
    assert.equal(five.stepAt(five.startOf(s)), s);
    assert.equal(five.stepAt(five.startOf(s) + STEP - 0.01), s);
  }
  assert.equal(five.stepAt(pause), 5);
});
test('Next and Previous move one step', () => {
  assert.equal(five.stepFrom(inStep(1), 1), 2);
  assert.equal(five.stepFrom(inStep(3), -1), 2);
});
test('Next after the last step and Previous before the first wrap around', () => {
  assert.equal(five.stepFrom(inStep(4), 1), 0);
  assert.equal(five.stepFrom(inStep(0), -1), 4);
});
test('from the lead, Next goes to the first step and Previous to the last', () => {
  assert.equal(five.stepFrom(lead, 1), 0);
  assert.equal(five.stepFrom(lead, -1), 4);
});
test('from the pause at the end, Next goes to the first step and Previous to the last', () => {
  assert.equal(five.stepFrom(pause, 1), 0);
  assert.equal(five.stepFrom(pause, -1), 4);
});
test('a single step is always the one to go to', () => {
  const one = timeline(1);
  for (const t of [0, one.startOf(0) + 1, one.seconds - 0.1]) for (const by of [-1, 1]) assert.equal(one.stepFrom(t, by), 0);
});
