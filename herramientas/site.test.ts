import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type TestContext, test } from 'node:test';
import { DEFAULT_CONFIG } from '../sim/config.ts';
import { peopleAt, type Recording } from '../web/recording.ts';
import { dayFile, lastVisibleStep, liveStep } from '../web/site.ts';
import { advanceLive } from './site.ts';

const HOUR = 60 * 60 * 1000;
const START = Date.parse('2027-01-01T12:00:00Z');

function setup(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'directo-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const directory = join(root, 'web');
  const worldFile = join(root, 'world.json');
  const run = (now: number) =>
    advanceLive({ directory, worldFile, now, seed: 1, daysAhead: 3, daysKept: 5 }, DEFAULT_CONFIG);
  const day = (n: number) => JSON.parse(readFileSync(join(directory, dayFile(n)), 'utf8')) as Recording;
  return { directory, worldFile, run, day };
}

test('una hora real es un día del mundo, con margen por delante', (t) => {
  const { run, day } = setup(t);
  const site = run(START);
  assert.ok(site.live);
  assert.equal(liveStep(site.live, START), 48, 'empieza a las 8 de la mañana');
  assert.equal(liveStep(site.live, START + HOUR) - liveStep(site.live, START), 144);
  assert.deepEqual([site.firstDay, site.lastDay], [0, 3]);
  // El final de un día y el principio del siguiente son el mismo instante.
  assert.deepEqual(
    peopleAt(day(0), 144).map(({ id, x, y }) => [id, x, y]),
    peopleAt(day(1), 0).map(({ id, x, y }) => [id, x, y]),
  );
});

test('da lo mismo ejecutarlo cada hora que saltarse varias', (t) => {
  const steady = setup(t);
  const irregular = setup(t);
  for (let hour = 0; hour <= 9; hour++) steady.run(START + hour * HOUR);
  irregular.run(START);
  irregular.run(START + 9 * HOUR);
  assert.equal(readFileSync(irregular.worldFile, 'utf8'), readFileSync(steady.worldFile, 'utf8'));
  const files = readdirSync(steady.directory).sort();
  assert.deepEqual(readdirSync(irregular.directory).sort(), files);
  for (const file of files) {
    assert.equal(readFileSync(join(irregular.directory, file), 'utf8'), readFileSync(join(steady.directory, file), 'utf8'));
  }
  assert.ok(!files.includes(dayFile(3)), 'los días viejos se borran');
});

test('tras una parada larga se pone al día sin huecos', (t) => {
  const { run, directory } = setup(t);
  run(START);
  const site = run(START + 40 * HOUR);
  for (let n = site.firstDay; n <= site.lastDay; n++) assert.ok(readdirSync(directory).includes(dayFile(n)), `día ${n}`);
  assert.ok(site.firstDay <= 40 && site.lastDay >= 43);
});

test('un cambio de formato rehace hoy y los siguientes, y olvida los anteriores', (t) => {
  const { run, directory, day } = setup(t);
  run(START);
  run(START + 3 * HOUR);
  const before = day(3);
  for (const n of [0, 1, 2, 3, 4, 5, 6]) writeFileSync(join(directory, dayFile(n)), '{"version":0}');
  const site = run(START + 3 * HOUR);
  assert.deepEqual([site.firstDay, site.lastDay], [3, 6]);
  assert.deepEqual(day(3), before);
  assert.ok(!readdirSync(directory).includes(dayFile(2)));
});

test('no enseña el futuro ni pasa de lo publicado', (t) => {
  const { run } = setup(t);
  const site = run(START);
  assert.equal(lastVisibleStep(site, START), 48);
  assert.equal(lastVisibleStep(site, START + 100 * HOUR), 4 * 144);
});

test('si falta el mundo guardado se para, en vez de empezar de cero', (t) => {
  const { run, worldFile } = setup(t);
  run(START);
  rmSync(worldFile);
  assert.throws(() => run(START + HOUR), /recuperar una copia/);
});
