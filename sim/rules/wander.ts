import { findPath } from '../path.ts';
import { randomChance, randomInt } from '../random.ts';
import type { Rule } from './rule.ts';

/** Quien no tiene nada que hacer da un paseo de vez en cuando. Provisional hasta que sepan decidir (#7). */
export const wander: Rule = {
  name: 'wander',
  step(world, config) {
    const { chancePerStep, radius } = config.wandering;
    const { width, height } = world.map;
    for (const person of world.people) {
      if (person.path.length > 0 || !randomChance(world.random, chancePerStep)) continue;
      const x = (person.cell % width) + randomInt(world.random, -radius, radius);
      const y = Math.floor(person.cell / width) + randomInt(world.random, -radius, radius);
      if (x < 0 || x >= width || y < 0 || y >= height) continue;
      // Si no se puede llegar, se queda donde está y otro día será.
      person.path = findPath(world.map, person.cell, y * width + x) ?? [];
    }
  },
};
