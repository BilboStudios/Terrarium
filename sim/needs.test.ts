import assert from 'node:assert/strict';
import { test } from 'node:test';
import { momentAt, STEPS_PER_DAY, STEPS_PER_YEAR } from './clock.ts';
import { type Config, DEFAULT_CONFIG } from './config.ts';
import { causeChain } from './events.ts';
import { advance, createWorld } from './world.ts';

/** Sin nadie que llegue de fuera. */
const ALONE: Config = { ...DEFAULT_CONFIG, strangers: { ...DEFAULT_CONFIG.strangers, chancePerDay: 0 } };

for (const seed of [1, 2, 3]) {
  test(`con comida suficiente nadie muere de hambre en 5 años (semilla ${seed})`, () => {
    const world = createWorld(seed, DEFAULT_CONFIG);
    advance(world, DEFAULT_CONFIG, 5 * STEPS_PER_YEAR);
    assert.ok(world.people.length >= 50);
    assert.ok(world.dead.every((person) => person.starving === null));
  });
}

test('sin comida mueren todos y queda registrada la causa', () => {
  const config: Config = { ...ALONE, bushes: { ...DEFAULT_CONFIG.bushes, maxFood: 0 } };
  const world = createWorld(1, config);
  world.animals = [];
  advance(world, config, 10 * STEPS_PER_DAY);
  assert.equal(world.people.length, 0);
  assert.equal(world.dead.length, 50);
  const deaths = world.events.filter(({ type }) => type === 'death');
  assert.equal(new Set(deaths.map(({ people }) => people[0])).size, 50);
  for (const death of deaths) {
    const chain = causeChain(world, death.id);
    assert.deepEqual(chain.map(({ type }) => type), ['death', 'starving']);
    assert.deepEqual(chain[1]?.people, death.people);
    assert.equal(world.dead.find(({ id }) => id === death.people[0])?.diedAt, death.step);
  }
  // Un mundo vacío sigue avanzando.
  advance(world, config, STEPS_PER_DAY);
});

test('quien encuentra comida a tiempo se salva', () => {
  const config: Config = structuredClone(ALONE);
  const world = createWorld(1, config);
  for (const person of world.people) person.hunger = 100;
  advance(world, config, 3 * STEPS_PER_DAY);
  assert.ok(world.events.every(({ type }) => type !== 'death'));
  assert.equal(world.people.length, 50);
  assert.ok(world.people.every((person) => person.starving === null));
});

test('casi todos duermen de noche y están despiertos de día', () => {
  const world = createWorld(5, DEFAULT_CONFIG);
  advance(world, DEFAULT_CONFIG, 5 * STEPS_PER_DAY);
  const asleep = (hour: number) => {
    while (momentAt(world.step).hour !== hour) advance(world, DEFAULT_CONFIG, 1);
    return world.people.filter(({ activity }) => activity === 'sleep').length;
  };
  assert.ok(asleep(1) >= 45);
  assert.ok(asleep(12) <= 5);
});
