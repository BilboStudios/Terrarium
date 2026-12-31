import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { lightFire } from './actions/light-fire.ts';
import { STEPS_PER_DAY, STEPS_PER_HOUR } from './clock.ts';
import { DEFAULT_CONFIG } from './config.ts';
import { distanceBetweenCells, isWalkable } from './map.ts';
import type { Person } from './person.ts';
import { burn } from './rules/burn.ts';
import { growTrees } from './rules/grow-trees.ts';
import { deserializeWorld } from './save.ts';
import { plantTrees } from './trees.ts';
import { advance, createWorld } from './world.ts';

const config = DEFAULT_CONFIG;

test('los árboles salen siempre igual, en hierba y sin quitar sitio a los arbustos', () => {
  for (let seed = 0; seed < 30; seed++) {
    const { map, trees } = createWorld(seed, config);
    assert.deepEqual(plantTrees(seed, map, config.trees), trees);
    assert.ok(trees.length > 50, `semilla ${seed}: ${trees.length}`);
    assert.equal(new Set([...trees, ...map.bushes].map(({ cell }) => cell)).size, trees.length + map.bushes.length);
    assert.ok(trees.every(({ cell }) => isWalkable(map, cell)));
  }
});

test('las ramas vuelven a crecer y las hogueras se apagan sin leña', () => {
  const world = createWorld(1, config);
  const [tree] = world.trees;
  assert.ok(tree);
  tree.wood = 0;
  for (let i = 0; i < config.trees.stepsPerWood; i++) growTrees.step(world, config);
  assert.equal(tree.wood, 1);
  world.fires = [{ cell: 1, fuel: 2 }, { cell: 9, fuel: 1 }];
  burn.step(world, config);
  assert.deepEqual(world.fires, [{ cell: 1, fuel: 1 }]);
  burn.step(world, config);
  assert.deepEqual(world.fires, []);
});

test('solo enciende hogueras un adulto con leña, de noche, acompañado y lejos de otra', () => {
  const world = createWorld(1, config);
  const person = world.people[0] as Person;
  const other = world.people[1] as Person;
  const free = [...world.map.terrain].findIndex((_, cell) => isWalkable(world.map, cell) && ![...world.trees, ...world.map.bushes].some((thing) => thing.cell === cell));
  world.people = [person, other];
  person.cell = other.cell = free;
  person.wood = config.fires.minWood;
  world.step = 20 * STEPS_PER_HOUR;
  const can = () => lightFire.evaluate(person, world, config) !== null;
  assert.ok(can());
  world.step = 12 * STEPS_PER_HOUR;
  assert.ok(!can(), 'de día');
  world.step = 20 * STEPS_PER_HOUR;
  person.wood = 1;
  assert.ok(!can(), 'sin leña');
  person.wood = 4;
  world.people = [person];
  assert.ok(!can(), 'a solas');
  world.people = [person, other];
  const { bornAt } = person;
  person.bornAt = world.step;
  assert.ok(!can(), 'un niño');
  person.bornAt = bornAt;
  lightFire.step(person, world, config);
  assert.equal(world.fires.length, 1);
  assert.notEqual(world.fires[0]?.cell, person.cell, 'no se queda dentro del fuego');
  assert.equal(person.wood, 0);
  person.wood = 4;
  assert.ok(!can(), 'junto a otra');
});

test('la gente se junta de noche alrededor del fuego, y la primera hoguera se registra una sola vez', () => {
  const world = createWorld(1, config);
  advance(world, config, 5 * STEPS_PER_DAY + 23 * STEPS_PER_HOUR);
  const { map, fires, people } = world;
  const near = people.filter(({ cell }) => fires.some((fire) => distanceBetweenCells(map, cell, fire.cell) <= config.fires.seats));
  assert.ok(near.length > people.length / 3, `${near.length} de ${people.length}`);
  for (const [i, a] of fires.entries()) for (const b of fires.slice(i + 1)) assert.ok(distanceBetweenCells(map, a.cell, b.cell) >= config.fires.spacing);
  assert.equal(world.events.filter(({ type }) => type === 'first-fire').length, 1);
  assert.ok(people.every(({ wood }) => wood >= 0 && wood <= config.gatherWood.maxCarried));
});

test('un mundo anterior gana árboles sin perder nada', () => {
  const text = readFileSync(join(import.meta.dirname, 'fixtures/world-v7.json'), 'utf8');
  const before = JSON.parse(text);
  const { trees, fires, ...after } = deserializeWorld(text);
  assert.ok(trees.length > 0);
  assert.deepEqual(fires, []);
  assert.deepEqual(after.map, before.map);
  assert.deepEqual(after.events, before.events);
  assert.partialDeepStrictEqual(after.people, before.people.map((person: object) => ({ ...person, wood: 0 })));
});
