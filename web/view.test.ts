import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clampCamera, panCamera, zoomCamera } from './camera.ts';
import { clockAt, firesAt, foodAt, hutsAt, insideHuts, parseRecording, peopleAt, type Recording, woodAt } from './recording.ts';

const recording: Recording = {
  version: 6,
  startStep: 144 * 24 + 144 + 87,
  frames: 4,
  time: { minutesPerStep: 10, daysPerYear: 24 },
  map: { width: 4, height: 2, water: '~', terrain: '........' },
  bushes: [{ cell: 0, food: 3 }, { cell: 5, food: 1 }],
  bushChanges: [[1, 0, 2], [3, 1, 0]],
  trees: [{ cell: 2, wood: 6 }],
  treeChanges: [[2, 0, 5]],
  fires: [{ cell: 6, from: 1, to: 3 }],
  hutWood: 4,
  huts: [{ cell: 3, wood: 2, from: 1, to: null }],
  hutChanges: [[2, 0, 4]],
  people: [
    { id: 1, sex: 'female', stage: 'adult', from: 0, cells: [0, 5, 5, 4], activities: [[0, 'stroll', null, {}], [2, 'eat', null, { hunger: 60 }]] },
    { id: 2, sex: 'male', stage: 'child', from: 2, cells: [3], activities: [] },
  ],
  news: [],
};

test('coloca a los habitantes entre dos instantes', () => {
  assert.deepEqual(peopleAt(recording, 0.5), [{ id: 1, sex: 'female', stage: 'adult', x: 0.5, y: 0.5, walking: 1, activity: 'stroll' }]);
  assert.deepEqual(peopleAt(recording, 2.5).map(({ id, x, walking }) => [id, x, walking]), [[1, 0.5, -1], [2, 3, 0]]);
  assert.deepEqual(peopleAt(recording, 2).map(({ activity }) => activity), ['eat', null]);
  assert.deepEqual(peopleAt(recording, 3).map(({ id }) => id), [1], 'quien se acaba deja de verse');
});

test('sabe la comida y la fecha de cada instante', () => {
  assert.deepEqual(foodAt(recording, 0), [3, 1]);
  assert.deepEqual(foodAt(recording, 1), [2, 1]);
  assert.deepEqual(foodAt(recording, 3), [2, 0]);
  assert.deepEqual(clockAt(recording, 0), { year: 2, day: 2, hour: 14.5 });
});

test('sabe qué hogueras arden y cuánta leña queda', () => {
  assert.deepEqual([0, 1, 2.5, 3].map((time) => firesAt(recording, time).length), [0, 1, 1, 0]);
  assert.deepEqual([woodAt(recording, 1), woodAt(recording, 2)], [[6], [5]]);
});

test('sabe cómo van las chozas y quién duerme dentro', () => {
  assert.deepEqual([0, 1, 2].map((time) => hutsAt(recording, time)), [[], [{ cell: 3, progress: 0.5 }], [{ cell: 3, progress: 1 }]]);
  const person = { id: 7, sex: 'male', stage: 'adult', x: 3, y: 0, walking: 0, activity: 'sleep' } as const;
  const people = [person, { ...person, id: 8, activity: 'stroll' }, { ...person, id: 9, x: 2 }, { ...person, id: 10, stage: 'infant', activity: 'carried' } as const];
  assert.deepEqual([...insideHuts(recording, hutsAt(recording, 2), people).keys()], [7, 10]);
  assert.equal(insideHuts(recording, hutsAt(recording, 1), people).size, 0, 'a medio hacer no da cobijo');
});

test('rechaza grabaciones de otra versión', () => {
  assert.throws(() => parseRecording({ version: 2 }));
  assert.throws(() => parseRecording(null));
});

test('la cámara no enseña nada fuera del mapa', () => {
  const view = { width: 400, height: 800 };
  const world = { width: 1000, height: 500 };
  const far = clampCamera({ x: -50, y: 9999, scale: 0.01 }, view, world);
  assert.equal(far.scale, 1.6);
  assert.deepEqual([far.x, far.y], [125, 250]);
  assert.equal(panCamera(far, view, world, -160, 0).x, 225);
});

test('el zoom deja quieto el punto señalado', () => {
  const view = { width: 400, height: 400 };
  const world = { width: 2000, height: 2000 };
  const camera = { x: 1000, y: 1000, scale: 2 };
  const point = { x: 300, y: 120 };
  const zoomed = zoomCamera(camera, view, world, 2, point);
  const worldPoint = (c: typeof camera) => [c.x + (point.x - 200) / c.scale, c.y + (point.y - 200) / c.scale];
  assert.equal(zoomed.scale, 4);
  assert.deepEqual(worldPoint(zoomed), worldPoint(camera));
});
