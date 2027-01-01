import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STEPS_PER_YEAR } from '../sim/clock.ts';
import { DEFAULT_CONFIG } from '../sim/config.ts';
import { advance, createWorld } from '../sim/world.ts';
import { PHRASES } from '../web/news.ts';
import { animalsAt, firesAt, foodAt, hutsAt, peopleAt, woodAt } from '../web/recording.ts';
import { NEWS_INTEREST, record } from './record.ts';

test('la grabación reproduce lo mismo que la simulación', () => {
  const recorded = createWorld(3, DEFAULT_CONFIG);
  const world = createWorld(3, DEFAULT_CONFIG);
  for (const { bushes } of [recorded.map, world.map]) for (const bush of bushes) bush.food = 0;
  const recording = record(recorded, DEFAULT_CONFIG, 200);
  assert.equal(recording.frames, 201);
  for (const frame of [0, 1, 99, 130, 200]) {
    advance(world, DEFAULT_CONFIG, frame - world.step);
    assert.deepEqual(
      peopleAt(recording, frame).map(({ id, x, y, activity }) => [id, y * world.map.width + x, activity]),
      world.people.map(({ id, cell, activity }) => [id, cell, activity]),
    );
    assert.deepEqual(
      animalsAt(recording, frame).map(({ id, x, y }) => [id, y * world.map.width + x]),
      world.animals.map(({ id, cell }) => [id, cell]),
    );
    assert.deepEqual(foodAt(recording, frame), world.map.bushes.map((bush) => bush.food));
    assert.deepEqual(woodAt(recording, frame), world.trees.map((tree) => tree.wood));
    assert.deepEqual(firesAt(recording, frame).map(({ cell }) => cell), world.fires.map(({ cell }) => cell));
  }
});

test('la grabación sigue a cada choza desde que empieza hasta que se cae', () => {
  const start = () => {
    const world = createWorld(1, DEFAULT_CONFIG);
    advance(world, DEFAULT_CONFIG, 5 * 144);
    world.huts.unshift({ cell: 1, wood: 0, owner: null });
    return world;
  };
  const recording = record(start(), DEFAULT_CONFIG, 12 * 144);
  assert.ok(recording.huts.some(({ from }) => from > 0) && recording.huts.some(({ to }) => to !== null));
  const world = start();
  for (const frame of [0, 1, 200, 900, 1728]) {
    advance(world, DEFAULT_CONFIG, 720 + frame - world.step);
    const expected = world.huts.map(({ cell, wood }) => ({ cell, progress: wood / DEFAULT_CONFIG.huts.woodNeeded }));
    assert.deepEqual(hutsAt(recording, frame), expected);
  }
});

test('todo suceso destacado tiene su frase en los dos idiomas', () => {
  const world = createWorld(1, DEFAULT_CONFIG);
  advance(world, DEFAULT_CONFIG, 8 * STEPS_PER_YEAR);
  const types = new Set(world.events.filter(({ interest }) => interest >= NEWS_INTEREST).map(({ type }) => type));
  assert.ok(types.size > 4);
  for (const type of types) for (const phrases of Object.values(PHRASES)) assert.ok(phrases[type], type);
});
