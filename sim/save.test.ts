import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { STEPS_PER_DAY } from './clock.ts';
import { DEFAULT_CONFIG } from './config.ts';
import { deserializeWorld, migrate, serializeWorld } from './save.ts';
import { advance, createWorld, WORLD_VERSION } from './world.ts';

test('avanzar 10 días da lo mismo que avanzar 5, guardar, cargar y avanzar 5', () => {
  // Con los arbustos vacíos hay cambios en marcha en el momento de guardar.
  const start = () => {
    const world = createWorld(11, DEFAULT_CONFIG);
    world.map.bushes.forEach((bush, i) => {
      bush.food = 0;
      bush.growth = i % 50;
    });
    return world;
  };
  const whole = start();
  advance(whole, DEFAULT_CONFIG, 10 * STEPS_PER_DAY);

  const half = start();
  advance(half, DEFAULT_CONFIG, 5 * STEPS_PER_DAY);
  const loaded = deserializeWorld(serializeWorld(half));
  assert.deepEqual(loaded, half);
  advance(loaded, DEFAULT_CONFIG, 5 * STEPS_PER_DAY);

  assert.equal(whole.step, 1440);
  assert.equal(serializeWorld(loaded), serializeWorld(whole));
});

test('aplica las migraciones en orden desde la versión guardada', () => {
  const migrations = [
    (state: Record<string, unknown>) => ({ ...state, trail: 'uno' }),
    (state: Record<string, unknown>) => ({ ...state, trail: `${state['trail']}, dos` }),
  ];
  assert.deepEqual(migrate({ version: 1 }, migrations, 3), { version: 3, trail: 'uno, dos' });
  assert.deepEqual(migrate({ version: 2, trail: 'x' }, migrations, 3), { version: 3, trail: 'x, dos' });
  assert.deepEqual(migrate({ version: 3 }, migrations, 3), { version: 3 });
});

test('carga un mundo de la versión 1 y puede seguir con él', () => {
  const world = deserializeWorld(readFileSync(join(import.meta.dirname, 'fixtures/world-v1.json'), 'utf8'));
  assert.equal(world.version, WORLD_VERSION);
  assert.equal(world.step, 100);
  assert.deepEqual(world.people, []);
  advance(world, DEFAULT_CONFIG, STEPS_PER_DAY);
  assert.equal(world.step, 244);
});

test('carga mundos con habitantes de todas las versiones anteriores', () => {
  for (let version = 2; version < WORLD_VERSION; version++) {
    const world = deserializeWorld(readFileSync(join(import.meta.dirname, `fixtures/world-v${version}.json`), 'utf8'));
    assert.equal(world.people.length, 3, `versión ${version}`);
    advance(world, DEFAULT_CONFIG, STEPS_PER_DAY);
    assert.equal(world.step, 244);
  }
});

test('rechaza archivos que no puede cargar', () => {
  assert.throws(() => deserializeWorld('{}'), /no contiene un mundo/);
  assert.throws(() => deserializeWorld('null'), /no contiene un mundo/);
  assert.throws(() => deserializeWorld('{"version":999}'), /solo llega/);
  assert.throws(() => migrate({ version: 1 }, [], 2), /Falta la migración/);
});
