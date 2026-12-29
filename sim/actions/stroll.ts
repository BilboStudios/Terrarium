import { findPath } from '../path.ts';
import { randomInt } from '../random.ts';
import type { Action } from './action.ts';

/** Dar un paseo. A los más valientes les apetece más. */
export const stroll: Action = {
  name: 'stroll',
  evaluate(person, _world, config) {
    const { courage } = person.traits;
    return { score: config.stroll.score + courage * config.stroll.courageWeight, reasons: { courage } };
  },
  start(person, world, config) {
    const { radius } = config.stroll;
    const { width, height } = world.map;
    const x = (person.cell % width) + randomInt(world.random, -radius, radius);
    const y = Math.floor(person.cell / width) + randomInt(world.random, -radius, radius);
    const inside = x >= 0 && x < width && y >= 0 && y < height;
    // Si no se puede llegar, el paseo acaba enseguida y decide otra cosa.
    person.path = (inside && findPath(world.map, person.cell, y * width + x)) || [];
  },
  step: (person) => person.path.length === 0,
};
