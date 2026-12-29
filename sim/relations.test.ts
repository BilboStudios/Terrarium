import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shareFood } from './actions/share-food.ts';
import { STEPS_PER_YEAR } from './clock.ts';
import { DEFAULT_CONFIG } from './config.ts';
import { causeChain } from './events.ts';
import type { Person } from './person.ts';
import { affinityWith, changeAffinity, naturalAffinity, relationWith } from './relations.ts';
import { dispute } from './rules/dispute.ts';
import { advance, createWorld } from './world.ts';

/** Tres personas en un arbusto con comida. */
function setup() {
  const world = createWorld(2, DEFAULT_CONFIG);
  const [a, b, c] = world.people as [Person, Person, Person];
  world.people = [a, b, c];
  const bush = world.map.bushes[0];
  assert.ok(bush);
  for (const person of world.people) Object.assign(person, { cell: bush.cell, hunger: 60, tiredness: 0, activity: 'rest' });
  a.hunger = 0;
  return { world, a, b, c, bush };
}

test('comparte la comida con quien mejor le cae', () => {
  const { world, a, b, c, bush } = setup();
  const share = () => {
    b.hunger = c.hunger = 60;
    shareFood.start(a, world, DEFAULT_CONFIG);
    shareFood.step(a, world, DEFAULT_CONFIG);
    return b.hunger < 60 ? 'b' : c.hunger < 60 ? 'c' : null;
  };
  changeAffinity(world, DEFAULT_CONFIG, a, b, 40, null);
  assert.equal(share(), 'b');
  assert.equal(bush.food, DEFAULT_CONFIG.bushes.maxFood - 1);
  assert.equal(affinityWith(b, a.id), DEFAULT_CONFIG.shareFood.gratitude, 'quien recibe lo agradece');
  changeAffinity(world, DEFAULT_CONFIG, a, c, 90, null);
  assert.equal(share(), 'c');
});

test('a quien odia no le ofrece comida', () => {
  const { world, a, b, c } = setup();
  a.traits.generosity = 10;
  for (const other of [b, c]) changeAffinity(world, DEFAULT_CONFIG, a, other, -100, null);
  assert.ok((shareFood.evaluate(a, world, DEFAULT_CONFIG)?.score ?? 0) <= 0);
});

test('disputarse la comida deja rencor, y si acaba en enemistad se registra con su causa', () => {
  const { world, a, b, c, bush } = setup();
  world.people = [a, b];
  bush.food = 1;
  Object.assign(a.traits, { courage: 100 });
  Object.assign(b.traits, { courage: 0, temper: 100 });
  const before = world.events.length;
  a.activity = b.activity = 'eat';
  dispute.step(world, DEFAULT_CONFIG);
  assert.equal(a.activity, 'eat', 'se queda el más decidido');
  assert.notEqual(b.activity, 'eat');
  assert.ok(affinityWith(b, a.id) < affinityWith(a, b.id), 'no se sienten igual de mal');
  assert.equal(world.events.length, before, 'una riña sin consecuencias no se apunta');

  changeAffinity(world, DEFAULT_CONFIG, b, a, -50 - affinityWith(b, a.id), null);
  b.activity = 'eat';
  dispute.step(world, DEFAULT_CONFIG);
  const enmity = world.events.at(-1);
  assert.ok(enmity);
  assert.deepEqual([enmity.type, enmity.people], ['enmity', [b.id, a.id]]);
  assert.deepEqual(causeChain(world, enmity.id).map(({ type }) => type), ['enmity', 'dispute']);
  assert.equal(relationWith(b, a.id)?.bond, 'enemy');
  assert.equal(relationWith(a, c.id), undefined);
});

test('una amistad no se acaba al primer roce', () => {
  const { world, a, b } = setup();
  const types = () => world.events.slice(1).map(({ type }) => type);
  changeAffinity(world, DEFAULT_CONFIG, a, b, 65, null);
  changeAffinity(world, DEFAULT_CONFIG, a, b, -15, null);
  assert.deepEqual(types(), ['friendship']);
  changeAffinity(world, DEFAULT_CONFIG, a, b, -20, null);
  assert.deepEqual(types(), ['friendship', 'falling-out']);
});

test('con el trato aparecen amigos y enemigos, y no siempre es mutuo', () => {
  const world = createWorld(1, DEFAULT_CONFIG);
  advance(world, DEFAULT_CONFIG, 3 * STEPS_PER_YEAR);
  const bonds = world.people.flatMap((person) => person.relations.map((relation) => ({ person, relation })));
  assert.ok(bonds.some(({ relation }) => relation.bond === 'friend'));
  assert.ok(bonds.some(({ relation }) => relation.bond === 'enemy'));
  assert.ok(bonds.every(({ relation }) => Math.abs(relation.affinity) <= 100));
  const [a, b] = world.people as [Person, Person];
  assert.notEqual(naturalAffinity(a, b, DEFAULT_CONFIG), naturalAffinity(b, a, DEFAULT_CONFIG));
});
