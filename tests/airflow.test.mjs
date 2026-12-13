import test from 'node:test';
import assert from 'node:assert/strict';
import { ventilation, windows, openingTour } from '../src/lib/airflow.ts';
test('each window can participate in a route and disappears when closed', () => {
  for (const w of windows) {
    const partner = w.face === 'West' ? 'east' : 'west';
    const state = { doorA: true, doorB: true, [partner]: true, [w.id]: true };
    assert.ok(ventilation(state).roles[w.id]);
    assert.equal(ventilation({ ...state, [w.id]: false }).active.size, 0);
  }
});
test('closing the direct door diverts the path through 04 and 08', () => {
  const state = { west: true, east: true, doorA: false, doorB: true };
  const { active } = ventilation(state);
  for (const link of ['9-4', '4-8', '8-6']) assert.ok(active.has(link));
  assert.equal(ventilation({ ...state, doorB: false }).active.size, 0);
});

test('the first two examples isolate the effect of a single door', () => {
  const [closed, open] = openingTour;
  assert.deepEqual({ ...closed, doorA: true }, open);
  const detour = ventilation(closed);
  const direct = ventilation(open);
  assert.equal(detour.label, 'W41 in → W22 out');
  assert.equal(direct.label, detour.label);
  assert.ok(detour.active.has('4-8'));
  assert.ok(!detour.active.has('9-6'));
  assert.ok(direct.active.has('9-6'));
  assert.ok(!direct.active.has('4-8'));
});

test('manual changes leave the tour presets intact', () => {
  const first = openingTour[0];
  const custom = { ...first, w36: true };
  assert.equal(ventilation(custom).roles.w36, 'Outlet');
  assert.equal(ventilation(first).roles.w36, undefined);
  assert.ok(openingTour.every((layout) => ventilation(layout).active.size));
});
