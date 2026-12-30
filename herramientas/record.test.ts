import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STEPS_PER_YEAR } from '../sim/clock.ts';
import { DEFAULT_CONFIG } from '../sim/config.ts';
import { advance, createWorld } from '../sim/world.ts';
import { PHRASES } from '../web/news.ts';
import { firesAt, foodAt, peopleAt, woodAt } from '../web/recording.ts';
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
    assert.deepEqual(foodAt(recording, frame), world.map.bushes.map((bush) => bush.food));
    assert.deepEqual(woodAt(recording, frame), world.trees.map((tree) => tree.wood));
    assert.deepEqual(firesAt(recording, frame).map(({ cell }) => cell), world.fires.map(({ cell }) => cell));
  }
});

test('todo suceso destacado tiene su frase en los dos idiomas', () => {
  const world = createWorld(1, DEFAULT_CONFIG);
  advance(world, DEFAULT_CONFIG, 8 * STEPS_PER_YEAR);
  const types = new Set(world.events.filter(({ interest }) => interest >= NEWS_INTEREST).map(({ type }) => type));
  assert.ok(types.size > 4);
  for (const type of types) for (const phrases of Object.values(PHRASES)) assert.ok(phrases[type], type);
});
