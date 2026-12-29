import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_CONFIG } from '../sim/config.ts';
import { advance, createWorld } from '../sim/world.ts';
import { foodAt, peopleAt } from '../web/recording.ts';
import { record } from './record.ts';

test('la grabación reproduce lo mismo que la simulación', () => {
  const recorded = createWorld(3, DEFAULT_CONFIG);
  const world = createWorld(3, DEFAULT_CONFIG);
  for (const { bushes } of [recorded.map, world.map]) for (const bush of bushes) bush.food = 0;
  const recording = record(recorded, DEFAULT_CONFIG, 200);
  assert.equal(recording.frames, 201);
  for (const frame of [0, 1, 99, 200]) {
    advance(world, DEFAULT_CONFIG, frame - world.step);
    assert.deepEqual(
      peopleAt(recording, frame).map(({ id, x, y, activity }) => [id, y * world.map.width + x, activity]),
      world.people.map(({ id, cell, activity }) => [id, cell, activity]),
    );
    assert.deepEqual(foodAt(recording, frame), world.map.bushes.map((bush) => bush.food));
  }
});
