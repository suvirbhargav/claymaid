// When each step plays, in seconds. Only numbers here, so it runs and is tested without a browser.
// The loop is: a short lead, then one step after another, then a pause before it starts again.
export const STEP = 2.2, LEAD = 0.5, TAIL = 1.4;

export function timeline(count) {
  const startOf = (s) => LEAD + s * STEP;
  // -1 during the lead, count during the pause at the end.
  const stepAt = (t) => Math.floor((t - LEAD) / STEP);
  return {
    seconds: LEAD + count * STEP + TAIL, startOf, stepAt,
    // The step that Previous (by = -1) or Next (by = 1) leads to from time t. Needs at least one step.
    // The lead counts as just before the first step and the pause as just after the last, so both ends wrap around.
    stepFrom: (t, by) => {
      const from = by > 0 ? Math.max(-1, Math.min(count - 1, stepAt(t))) : Math.max(0, Math.min(count, stepAt(t)));
      return (from + by + count) % count;
    },
  };
}
