import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type TestContext, test } from 'node:test';
import { DEFAULT_CONFIG } from '../sim/config.ts';
import type { GuestRequest } from '../sim/guests.ts';
import { guestState, parseGuests } from '../web/guests.ts';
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
  const run = (now: number, guests: GuestRequest[] | null = null) =>
    advanceLive({ directory, worldFile, now, seed: 1, daysAhead: 3, daysKept: 5, guests }, DEFAULT_CONFIG);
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

const guest: GuestRequest = {
  id: '0b7d5c1e-3f0a-4b7e-9a52-6a4f0c9d2e11',
  sex: 'male',
  traits: { sociability: 75, generosity: 50, courage: 25, temper: 0 },
  look: { skin: 1, hair: 2, clothes: 3 },
};

test('quien manda un personaje sabe cuándo llega y qué número tiene, sin cambiar lo ya enseñado', (t) => {
  const { run, day, directory } = setup(t);
  run(START);
  const before = [day(0), day(1)];
  const state = (now: number) => guestState(parseGuests(JSON.parse(readFileSync(join(directory, 'guests.json'), 'utf8'))), guest.id, now);
  assert.deepEqual(state(START), { kind: 'sent' });
  run(START + 1, [guest]);
  assert.deepEqual([day(0), day(1)], before);
  const coming = state(START + 1);
  assert.ok(coming.kind === 'coming');
  assert.equal(coming.arrivesAt, START + 2 * HOUR + HOUR / 24, 'a las 9 de la mañana de pasado mañana');
  const alive = state(coming.arrivesAt);
  assert.ok(alive.kind === 'alive');
  assert.deepEqual(day(2).people.find(({ id }) => id === alive.person)?.look, guest.look);
  // Si el servicio falla o se borra la cuenta cuando ya se le ha visto llegar, sigue ahí.
  run(START + 4 * HOUR, null);
  assert.deepEqual(state(START + 4 * HOUR), alive);
  run(START + 4 * HOUR, []);
  assert.deepEqual(state(START + 4 * HOUR), alive);
});

test('si nadie ve llegar a un personaje hasta tarde, borrar la cuenta no reescribe el pasado', (t) => {
  const { run, day } = setup(t);
  run(START, [guest]);
  const before = day(3);
  run(START + 3 * HOUR, []);
  assert.deepEqual(day(3), before);
});
