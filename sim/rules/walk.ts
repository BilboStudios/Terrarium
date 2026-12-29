import type { Rule } from './rule.ts';

/** Quien tiene un destino avanza hacia él. */
export const walk: Rule = {
  name: 'walk',
  step(world, config) {
    for (const person of world.people) {
      for (let i = 0; i < config.walking.cellsPerStep; i++) {
        const next = person.path.shift();
        if (next === undefined) break;
        person.cell = next;
      }
    }
  },
};
