import assert from 'node:assert/strict';
import { test } from 'node:test';
import { growBush, takeFood } from './bushes.ts';
import { DEFAULT_CONFIG } from './config.ts';
import { generateMap, GRASS, isWalkable, neighbours, WATER, type WorldMap } from './map.ts';
import { createRandom } from './random.ts';

const generate = (seed: number) => generateMap(createRandom(seed), DEFAULT_CONFIG);

function reachableFrom(map: WorldMap, start: number): Set<number> {
  const reached = new Set([start]);
  for (const cell of reached) {
    for (const next of neighbours(map.width, map.height, cell)) if (isWalkable(map, next)) reached.add(next);
  }
  return reached;
}

test('la misma semilla da el mismo mapa', () => {
  assert.deepEqual(generate(1), generate(1));
  assert.notEqual(generate(1).terrain, generate(2).terrain);
});

test('desde cualquier punto de salida se llega a toda la comida', () => {
  for (let seed = 0; seed < 100; seed++) {
    const map = generate(seed);
    assert.equal(map.terrain.length, map.width * map.height);
    const grass = map.terrain.split(GRASS).length - 1;
    const water = map.terrain.split(WATER).length - 1;
    assert.equal(grass + water, map.terrain.length);
    assert.ok(water > 0 && grass > map.terrain.length / 2, `semilla ${seed}: ${grass} de hierba`);
    // Toda la hierba está comunicada, así que vale con mirarlo desde una casilla.
    const reached = reachableFrom(map, map.terrain.indexOf(GRASS));
    assert.equal(reached.size, grass, `semilla ${seed}`);
    assert.ok(map.bushes.length >= 50, `semilla ${seed}: ${map.bushes.length} arbustos`);
    assert.ok(map.bushes.every((bush) => reached.has(bush.cell) && bush.food > 0));
    assert.equal(new Set(map.bushes.map((bush) => bush.cell)).size, map.bushes.length);
  }
});

test('los arbustos se agotan y se recuperan hasta su máximo', () => {
  const config = DEFAULT_CONFIG.bushes;
  const bush = { cell: 0, food: config.maxFood, growth: 0 };
  for (let i = 0; i < config.maxFood; i++) assert.ok(takeFood(bush));
  assert.equal(takeFood(bush), false);
  assert.equal(bush.food, 0);
  for (let i = 0; i < config.stepsPerFood - 1; i++) growBush(bush, config);
  assert.equal(bush.food, 0);
  growBush(bush, config);
  assert.equal(bush.food, 1);
  for (let i = 0; i < config.stepsPerFood * config.maxFood * 2; i++) growBush(bush, config);
  assert.equal(bush.food, config.maxFood);
});
