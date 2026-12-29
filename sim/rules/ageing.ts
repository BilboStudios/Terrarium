import { DAYS_PER_YEAR, STEPS_PER_DAY } from '../clock.ts';
import type { Config } from '../config.ts';
import { recordEvent } from '../events.ts';
import { die } from '../family.ts';
import { ageInYears } from '../person.ts';
import { randomChance } from '../random.ts';
import type { Rule } from './rule.ts';

/** Probabilidad de morir de viejo en un año. Crece cada vez más deprisa hasta la edad máxima. */
export function yearlyDeathChance(age: number, config: Config): number {
  const { startAge, maxAge } = config.ageing;
  const share = Math.min(1, Math.max(0, (age - startAge) / (maxAge - startAge)));
  return share * share * share * share;
}

/** La vejez se cobra a algunos cada día. */
export const ageing: Rule = {
  name: 'ageing',
  step(world, config) {
    if (world.step % STEPS_PER_DAY !== 0) return;
    for (const person of world.people) {
      const chance = yearlyDeathChance(ageInYears(person, world.step), config);
      if (chance === 0 || !randomChance(world.random, chance / DAYS_PER_YEAR)) continue;
      die(world, person, recordEvent(world, { type: 'old-age', people: [person.id], cause: null, interest: 5 }));
    }
  },
};
