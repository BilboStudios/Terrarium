import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STEPS_PER_DAY } from './clock.ts';
import { DEFAULT_CONFIG, type Config } from './config.ts';
import { strangers } from './rules/strangers.ts';
import { ageInYears } from './person.ts';
import { distanceBetweenCells, isWalkable } from './map.ts';
import { advance, createWorld } from './world.ts';

const always: Config = { ...DEFAULT_CONFIG, strangers: { ...DEFAULT_CONFIG.strangers, chancePerDay: 1, crowd: 1e9 } };
const arrivalStep = (DEFAULT_CONFIG.strangers.arrivalHour * STEPS_PER_DAY) / 24;

test('entran por el borde, sin conocer a nadie, y caminan hasta la gente', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const world = createWorld(seed, always);
    world.step = arrivalStep;
    strangers.step(world, always);
    const event = world.events.at(-1);
    assert.equal(event?.type, 'strangers');
    const group = world.people.slice(DEFAULT_CONFIG.settlers.count);
    assert.ok(group.length >= 1 && group.length <= always.strangers.maxGroup);
    assert.deepEqual(event.people, group.map(({ id }) => id));
    const { width, height } = world.map;
    for (const person of group) {
      const x = person.cell % width;
      const y = Math.floor(person.cell / width);
      assert.ok(isWalkable(world.map, person.cell) && (x === 0 || y === 0 || x === width - 1 || y === height - 1));
      assert.ok(ageInYears(person, world.step) >= always.strangers.minAge && ageInYears(person, world.step) <= always.strangers.maxAge);
      assert.deepEqual([person.mother, person.father, person.partner, person.relations], [null, null, null, []]);
      assert.ok(person.id < world.nextPersonId);
    }
    assert.equal(new Set(world.people.map(({ id }) => id)).size, world.people.length);
    const [first] = group;
    const goal = first?.path.at(-1);
    const steps = first?.path.length ?? 0;
    advance(world, DEFAULT_CONFIG, steps);
    assert.ok(first && goal !== undefined);
    assert.ok(distanceBetweenCells(world.map, first.cell, goal) <= 1, `semilla ${seed}`);
  }
});

test('no viene nadie a un mundo vacío ni a uno lleno', () => {
  const world = createWorld(1, always);
  world.step = arrivalStep;
  const { people, events } = world;
  world.people = [];
  strangers.step(world, always);
  world.people = people;
  strangers.step(world, { ...always, strangers: { ...always.strangers, crowd: people.length } });
  assert.equal(world.people.length, people.length);
  assert.equal(events.length, 1);
});
