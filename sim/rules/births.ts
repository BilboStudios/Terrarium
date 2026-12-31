import { STEPS_PER_DAY, STEPS_PER_YEAR } from '../clock.ts';
import { recordEvent } from '../events.ts';
import { findPerson, giveBirth } from '../family.ts';
import { ageInYears } from '../person.ts';
import { homeOf } from '../huts.ts';
import { randomChance } from '../random.ts';
import type { Rule } from './rule.ts';

/** Embarazos y partos. Son más probables cuanto mejor se come y con un techo, y nunca con un hijo muy pequeño. */
export const births: Rule = {
  name: 'births',
  step(world, config) {
    const { pregnancyDays, chancePerDay, homeFactor, maxAge, restYears } = config.births;
    for (const woman of [...world.people]) {
      if (woman.pregnancy) {
        if (world.step - woman.pregnancy.since >= pregnancyDays * STEPS_PER_DAY) giveBirth(world, config, woman);
        continue;
      }
      if (world.step % STEPS_PER_DAY !== 0 || woman.sex !== 'female') continue;
      const man = findPerson(world, woman.partner);
      if (!man || ageInYears(woman, world.step) > maxAge) continue;
      const recent = world.people.some(
        (child) => child.mother === woman.id && world.step - child.bornAt < restYears * STEPS_PER_YEAR,
      );
      const fed = 1 - woman.hunger / 100;
      if (recent || !randomChance(world.random, chancePerDay * fed * fed * (homeOf(world, woman, config) ? homeFactor : 1))) continue;
      const event = recordEvent(world, { type: 'pregnancy', people: [woman.id, man.id], cause: null, interest: 20 });
      woman.pregnancy = { since: world.step, father: man.id, fatherTraits: { ...man.traits }, event };
    }
  },
};
