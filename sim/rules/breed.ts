import { isGrown, SPECIES } from '../animals.ts';
import { STEPS_PER_DAY } from '../clock.ts';
import { randomChance } from '../random.ts';
import type { Rule } from './rule.ts';

/** Una vez al día, de madrugada, los animales adultos pueden criar. Cuantos más hay de su especie, menos crían. */
export const breed: Rule = {
  name: 'breed',
  step(world, config) {
    if (world.step % STEPS_PER_DAY !== (config.sleep.nightEnd * STEPS_PER_DAY) / 24) return;
    for (const species of SPECIES) {
      const { capacity, birthsPerDay } = config.animals[species];
      const all = world.animals.filter((animal) => animal.species === species);
      const grown = all.filter((animal) => isGrown(animal, world.step, config));
      if (grown.length < 2) continue;
      let count = all.length;
      for (const { cell } of grown) {
        if (!randomChance(world.random, birthsPerDay * Math.max(0, 1 - count / capacity))) continue;
        world.animals.push({ id: world.nextAnimalId++, species, bornAt: world.step, cell, goal: null });
        count++;
      }
    }
  },
};
