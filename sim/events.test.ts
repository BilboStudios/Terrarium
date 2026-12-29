import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_CONFIG } from './config.ts';
import { causeChain, type NewEvent, recordEvent } from './events.ts';
import { deserializeWorld, serializeWorld } from './save.ts';
import { advance, createWorld } from './world.ts';

const event = (cause: number | null, interest = 10): NewEvent => ({ type: 'arrival', people: [1], cause, interest });

test('la llegada del grupo es el primer suceso', () => {
  const world = createWorld(1, DEFAULT_CONFIG);
  const [arrival] = world.events;
  assert.equal(world.events.length, 1);
  assert.equal(arrival?.type, 'arrival');
  assert.equal(arrival?.people.length, 50);
});

test('recupera toda la cadena de causas, también tras guardar y cargar', () => {
  const world = createWorld(1, DEFAULT_CONFIG);
  const drought = recordEvent(world, event(null));
  advance(world, DEFAULT_CONFIG, 10);
  recordEvent(world, event(null));
  const hunger = recordEvent(world, event(drought));
  advance(world, DEFAULT_CONFIG, 10);
  const theft = recordEvent(world, event(hunger));
  const loaded = deserializeWorld(serializeWorld(world));
  assert.deepEqual(causeChain(loaded, theft).map(({ id, step }) => [id, step]), [[theft, 20], [hunger, 10], [drought, 0]]);
  assert.deepEqual(causeChain(loaded, drought).map(({ id }) => id), [drought]);
});

test('rechaza causas que no existen e intereses fuera de rango', () => {
  const world = createWorld(1, DEFAULT_CONFIG);
  assert.throws(() => recordEvent(world, event(99)), RangeError);
  assert.throws(() => recordEvent(world, event(null, 101)), RangeError);
  assert.throws(() => recordEvent(world, event(null, NaN)), RangeError);
  assert.equal(world.events.length, 1);
});
