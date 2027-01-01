import { STEPS_PER_DAY } from '../clock.ts';
import { createAdult } from '../person.ts';
import { randomChance, randomInt } from '../random.ts';
import { enterFromOutside } from './arrival.ts';
import type { Rule } from './rule.ts';

/** De vez en cuando llega gente de fuera por el borde del mapa y camina hasta donde ve a alguien. A un mundo vacío no viene nadie. */
export const strangers: Rule = {
  name: 'strangers',
  step(world, config) {
    const { chancePerDay, crowd, maxGroup, minAge, maxAge, arrivalHour } = config.strangers;
    if (world.step % STEPS_PER_DAY !== (arrivalHour * STEPS_PER_DAY) / 24 || world.people.length === 0) return;
    const { random } = world;
    if (!randomChance(random, chancePerDay * Math.max(0, 1 - world.people.length / crowd))) return;
    enterFromOutside(world, (cell) =>
      Array.from({ length: randomInt(random, 1, maxGroup) }, () =>
        createAdult(random, { id: world.nextPersonId++, step: world.step, minAge, maxAge }, () => cell),
      ),
    );
  },
};
