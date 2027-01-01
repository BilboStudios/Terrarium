import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { hunt } from './actions/hunt.ts';
import { type Animal, placeAnimals, SPECIES } from './animals.ts';
import { STEPS_PER_DAY, STEPS_PER_HOUR, STEPS_PER_YEAR } from './clock.ts';
import { DEFAULT_CONFIG } from './config.ts';
import { distanceBetweenCells, isWalkable } from './map.ts';
import type { Person } from './person.ts';
import { breed } from './rules/breed.ts';
import { graze } from './rules/graze.ts';
import { deserializeWorld } from './save.ts';
import { advance, createWorld } from './world.ts';

const config = DEFAULT_CONFIG;
const NOON = 12 * STEPS_PER_HOUR;

/** Un mundo a mediodía con una sola persona hambrienta y todos los animales donde se diga. */
function huntingGround(species: Animal['species'], distance: number) {
  const world = createWorld(1, config);
  world.step = NOON;
  const hunter = world.people[0] as Person;
  world.people = [hunter];
  Object.assign(hunter, { hunger: 90, decision: { step: NOON, chosen: 'hunt', options: [] } });
  const spot = [...world.map.terrain].findIndex((_, cell) => isWalkable(world.map, cell) && distanceBetweenCells(world.map, cell, hunter.cell) === distance);
  world.animals = world.animals.filter((animal) => animal.species === species);
  for (const animal of world.animals) animal.cell = spot;
  return { world, hunter };
}

test('los animales salen siempre igual y sobre la hierba', () => {
  for (let seed = 0; seed < 20; seed++) {
    const { map, animals } = createWorld(seed, config);
    assert.deepEqual(placeAnimals(seed, map, config.animals, 0), animals);
    assert.ok(animals.every(({ cell }) => isWalkable(map, cell)));
    for (const species of SPECIES) assert.ok(animals.filter((animal) => animal.species === species).length > config.animals[species].spared);
  }
});

test('huyen de quien se acerca, no de quien duerme, y de noche están quietos', () => {
  const near = (hour: number, activity: string | null) => {
    const { world, hunter } = huntingGround('deer', 2);
    hunter.activity = activity;
    world.step = hour * STEPS_PER_HOUR;
    for (let i = 0; i < 5; i++) graze.step(world, config);
    return Math.min(...world.animals.map(({ cell }) => distanceBetweenCells(world.map, cell, hunter.cell)));
  };
  assert.ok(near(12, null) > 2);
  assert.equal(near(23, null), 2);
  const { world, hunter } = huntingGround('deer', 2);
  hunter.activity = 'sleep';
  const before = world.animals.map(({ cell }) => cell);
  const calm = { ...config, animals: { ...config.animals, deer: { ...config.animals.deer, roamChance: 0 } } };
  for (let i = 0; i < 5; i++) graze.step(world, calm);
  assert.deepEqual(world.animals.map(({ cell }) => cell), before);
});

test('crían hasta llenar su sitio y no más, y siempre pisan hierba', () => {
  const world = createWorld(2, config);
  world.people = [];
  for (let day = 0; day < 20 * 24; day++) {
    world.step = day * STEPS_PER_DAY + config.sleep.nightEnd * STEPS_PER_HOUR;
    breed.step(world, config);
    graze.step(world, config);
    assert.ok(world.animals.every(({ cell }) => isWalkable(world.map, cell)));
  }
  for (const species of SPECIES) {
    const { length } = world.animals.filter((animal) => animal.species === species);
    const { capacity } = config.animals[species];
    assert.ok(length > capacity * 0.8 && length <= capacity, `${species}: ${length}`);
  }
  assert.equal(new Set(world.animals.map(({ id }) => id)).size, world.animals.length);
});

test('solo cazan de día los adultos con hambre, y nunca crías ni los últimos', () => {
  const { world, hunter } = huntingGround('deer', 3);
  const can = () => hunt.evaluate(hunter, world, config) !== null;
  assert.ok(can());
  world.step = 22 * STEPS_PER_HOUR;
  assert.ok(!can(), 'de noche');
  world.step = NOON;
  hunter.hunger = 10;
  assert.ok(!can(), 'sin hambre');
  hunter.hunger = 90;
  const { bornAt } = hunter;
  hunter.bornAt = NOON - 10 * STEPS_PER_YEAR;
  assert.ok(!can(), 'un niño');
  hunter.bornAt = bornAt;
  const { animals } = world;
  world.animals = animals.map((animal) => ({ ...animal, bornAt: NOON }));
  assert.ok(!can(), 'crías');
  world.animals = animals.slice(0, config.animals.deer.spared);
  assert.ok(!can(), 'los últimos');
});

test('de un ciervo come quien lo caza y quien tiene hambre cerca', () => {
  const { world, hunter } = huntingGround('deer', 1);
  const guest = { ...structuredClone(hunter), id: 98, hunger: 60 };
  const full = { ...structuredClone(hunter), id: 99, hunger: 5 };
  world.people.push(guest, full);
  const sure = { ...config, hunt: { ...config.hunt, catchChance: { rabbit: 1, deer: 1 } } };
  const { length } = world.animals;
  hunt.start(hunter, world, sure);
  assert.equal(hunt.step(hunter, world, sure), true);
  assert.equal(world.animals.length, length - 1);
  assert.deepEqual([hunter.hunger, guest.hunger, full.hunger], [90 - config.hunt.hungerPerPortion, 60 - config.hunt.hungerPerPortion, 5]);
  assert.equal(hunter.prey, null);
  const event = world.events.at(-1);
  assert.deepEqual([event?.type, event?.people], ['hunt', [hunter.id, 98]]);
});

test('un mundo anterior gana animales sin perder nada', () => {
  const text = readFileSync(join(import.meta.dirname, 'fixtures/world-v10.json'), 'utf8');
  const before = JSON.parse(text);
  const { animals, nextAnimalId, guests: _, ...after } = deserializeWorld(text);
  assert.ok(animals.length > 0);
  assert.equal(nextAnimalId, animals.length + 1);
  assert.deepEqual(after, { ...before, version: after.version, people: before.people.map((person: object) => ({ ...person, prey: null, look: null })) });
});

test('en diez años se caza sin acabar con ninguna especie', () => {
  const world = createWorld(1, config);
  advance(world, config, 10 * STEPS_PER_YEAR);
  assert.ok(world.events.some(({ type }) => type === 'hunt'));
  for (const species of SPECIES) assert.ok(world.animals.filter((animal) => animal.species === species).length >= config.animals[species].spared);
});
