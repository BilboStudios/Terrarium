import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STEPS_PER_DAY } from './clock.ts';
import { DEFAULT_CONFIG } from './config.ts';
import { type GuestRequest, updateGuests } from './guests.ts';
import { ageInYears } from './person.ts';
import { guests } from './rules/guests.ts';
import { deserializeWorld, serializeWorld } from './save.ts';
import { advance, createWorld } from './world.ts';

const config = { ...DEFAULT_CONFIG, strangers: { ...DEFAULT_CONFIG.strangers, chancePerDay: 0 } };
const arrivalStep = (config.guests.arrivalHour * STEPS_PER_DAY) / 24;
const request = (id: string): GuestRequest => ({
  id,
  sex: 'female',
  traits: { sociability: 100, generosity: 0, courage: 75, temper: 25 },
  look: { skin: 3, hair: 4, clothes: 5 },
});

test('llegan de uno en uno, por orden, con el aspecto y el carácter pedidos', () => {
  const world = createWorld(1, config);
  updateGuests(world, [request('a'), request('b')], STEPS_PER_DAY);
  advance(world, config, STEPS_PER_DAY);
  assert.deepEqual(world.guests.map(({ person }) => person), [null, null], 'no llegan antes de tiempo');
  advance(world, config, STEPS_PER_DAY);
  const [first, second] = world.guests;
  const person = world.people.find(({ id }) => id === first?.person);
  assert.ok(person);
  assert.equal(second?.person, null);
  const { sex, traits, look } = request('a');
  assert.deepEqual([person.sex, person.traits, person.look], [sex, traits, look]);
  const age = ageInYears(person, world.step);
  assert.ok(age >= config.guests.minAge && age <= config.guests.maxAge);
  assert.ok(world.events.some(({ type, people }) => type === 'strangers' && people.join() === String(person.id)));
  advance(world, config, STEPS_PER_DAY);
  assert.notEqual(world.guests[1]?.person, null);
});

test('esperan si no hay sitio, si ya hay demasiados o si no queda nadie', () => {
  const arrives = (limits: Partial<typeof config.guests>, empty = false) => {
    const world = createWorld(1, config);
    if (empty) world.people = [];
    updateGuests(world, [request('a'), request('b')], 0);
    const limited = { ...config, guests: { ...config.guests, ...limits } };
    for (const step of [arrivalStep, arrivalStep + STEPS_PER_DAY]) {
      world.step = step;
      guests.step(world, limited);
    }
    return world.guests.filter(({ person }) => person !== null).length;
  };
  assert.equal(arrives({}), 2);
  assert.equal(arrives({ crowd: config.settlers.count }), 0);
  assert.equal(arrives({ maxAlive: 1 }), 1);
  assert.equal(arrives({}, true), 0);
});

test('pedir dos veces lo mismo no cambia nada, y quien se retira deja la cola pero no el mundo', () => {
  const world = createWorld(1, config);
  updateGuests(world, [request('a'), request('b')], 0);
  updateGuests(world, [request('a'), request('b'), request('b')], 999);
  assert.deepEqual(world.guests.map(({ id, notBefore }) => [id, notBefore]), [['a', 0], ['b', 0]]);
  world.step = arrivalStep;
  guests.step(world, config);
  const count = world.people.length;
  updateGuests(world, [request('c')], arrivalStep + 2 * STEPS_PER_DAY);
  world.step += STEPS_PER_DAY;
  guests.step(world, config);
  assert.equal(world.people.length, count + 1, 'retirarse tarda en notarse');
  updateGuests(world, [request('c')], 0);
  world.step += STEPS_PER_DAY;
  guests.step(world, config);
  assert.deepEqual(world.guests.map(({ id, person }) => [id, person !== null]), [['a', true], ['b', true], ['c', true]]);
  assert.deepEqual(deserializeWorld(serializeWorld(world)), world);

  updateGuests(world, [request('d')], world.step);
  updateGuests(world, [], world.step);
  const settled = world.people.length;
  world.step += STEPS_PER_DAY;
  guests.step(world, config);
  assert.equal(world.people.length, settled);
  updateGuests(world, [], world.step);
  assert.deepEqual(world.guests.map(({ id }) => id), ['a', 'b', 'c']);
});

test('mientras no espera nadie, el mundo sigue exactamente igual', () => {
  const world = createWorld(1, config);
  const before = serializeWorld(world);
  world.step = arrivalStep;
  guests.step(world, config);
  world.step = 0;
  assert.equal(serializeWorld(world), before);
});
