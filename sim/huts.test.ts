import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { buildHut } from './actions/build-hut.ts';
import { STEPS_PER_DAY, STEPS_PER_HOUR, STEPS_PER_YEAR } from './clock.ts';
import { DEFAULT_CONFIG } from './config.ts';
import { findHutSite, homeOf, isBuilt } from './huts.ts';
import { distanceBetweenCells } from './map.ts';
import type { Person } from './person.ts';
import { huts } from './rules/huts.ts';
import { deserializeWorld } from './save.ts';
import { advance, createWorld } from './world.ts';

const config = DEFAULT_CONFIG;

function couple() {
  const world = createWorld(1, config);
  const [a, b] = world.people as [Person, Person];
  a.partner = b.id;
  b.partner = a.id;
  a.path = [];
  world.step = 12 * STEPS_PER_HOUR;
  return { world, a, b };
}

test('una pareja levanta su choza con la leña que lleva, y solo si es pareja', () => {
  const { world, a, b } = couple();
  a.wood = 4;
  assert.ok(buildHut.evaluate(a, world, config));
  buildHut.start(a, world, config);
  const hut = world.huts[0];
  assert.ok(hut);
  assert.equal(homeOf(world, a, config), null);
  a.path = [];
  a.cell = hut.cell;
  while (!buildHut.step(a, world, config));
  assert.deepEqual([hut.wood, a.wood], [4, 0]);

  hut.wood = config.huts.woodNeeded - 1;
  b.wood = 4;
  b.cell = hut.cell;
  buildHut.start(b, world, config);
  assert.equal(world.huts.length, 1, 'los dos trabajan en la misma');
  assert.ok(buildHut.step(b, world, config));
  assert.ok(isBuilt(hut, config));
  assert.equal(b.wood, 3, 'no pone más de la necesaria');
  assert.equal(homeOf(world, a, config), hut);
  assert.equal(homeOf(world, b, config), hut);
  assert.deepEqual(world.events.at(-1)?.people, [b.id, a.id]);
  assert.equal(buildHut.evaluate(b, world, config), null, 'con una basta');

  const single = world.people[2] as Person;
  single.wood = 4;
  assert.equal(buildHut.evaluate(single, world, config), null);
});

test('la choza pasa a la familia y, si no queda nadie, se cae', () => {
  const { world, a, b } = couple();
  const child = world.people[2] as Person;
  child.mother = a.id;
  const hut = { cell: 5, wood: config.huts.woodNeeded, owner: a.id as number | null };
  world.huts = [hut];
  world.step = STEPS_PER_DAY;
  const kill = (person: Person) => {
    world.people = world.people.filter((other) => other !== person);
    world.dead.push({ ...person, diedAt: world.step });
  };
  kill(a);
  huts.step(world, config);
  assert.equal(hut.owner, b.id);
  child.father = b.id;
  b.partner = null;
  kill(b);
  huts.step(world, config);
  assert.equal(hut.owner, child.id);
  kill(child);
  huts.step(world, config);
  assert.equal(hut.owner, null);
  assert.ok(!isBuilt(hut, config));
  for (let i = 0; i < config.huts.woodNeeded; i++) huts.step(world, config);
  assert.deepEqual(world.huts, []);
});

test('las chozas nuevas buscan sitio despejado cerca de las que hay', () => {
  const { world, a } = couple();
  const first = findHutSite(world, a.cell, config);
  assert.ok(first !== null);
  world.huts = [{ cell: first, wood: 0, owner: 99 }];
  const second = findHutSite(world, a.cell, config);
  assert.ok(second !== null);
  const distance = distanceBetweenCells(world.map, first, second);
  assert.ok(distance >= config.huts.spacing && distance <= config.huts.spacing + 4, `${distance}`);
});

test('con los años hay chozas, sus familias duermen dentro y todas tienen dueño vivo o se están cayendo', () => {
  const world = createWorld(1, config);
  advance(world, config, 6 * STEPS_PER_YEAR + STEPS_PER_DAY + 2 * STEPS_PER_HOUR);
  const built = world.huts.filter((hut) => isBuilt(hut, config));
  assert.ok(built.length >= 4, `${built.length}`);
  // Los que tienen hambre o están muy lejos duermen fuera, así que se mira la media de varias noches.
  let residents = 0;
  let inside = 0;
  for (let night = 0; night < 5; night++) {
    advance(world, config, STEPS_PER_DAY);
    for (const person of world.people) {
      const home = homeOf(world, person, config);
      if (home) residents++;
      if (home && person.activity === 'sleep' && person.cell === home.cell) inside++;
    }
  }
  assert.ok(inside > residents / 3, `${inside} de ${residents}`);
  const ids = new Set([...world.people, ...world.dead.filter(({ diedAt }) => world.step - diedAt < STEPS_PER_DAY)].map(({ id }) => id));
  for (const { owner } of world.huts) assert.ok(owner === null || ids.has(owner));
});

test('un mundo anterior sigue igual, todavía sin chozas', () => {
  const text = readFileSync(join(import.meta.dirname, 'fixtures/world-v8.json'), 'utf8');
  const { version, huts: none, ...after } = deserializeWorld(text);
  const { version: previous, ...before } = JSON.parse(text);
  assert.ok(version > previous);
  assert.deepEqual(none, []);
  assert.partialDeepStrictEqual(after, before);
});
