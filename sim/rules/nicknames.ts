import { STEPS_PER_DAY } from '../clock.ts';
import { recordEvent } from '../events.ts';
import { nextNaming } from '../nicknames.ts';
import type { Rule } from './rule.ts';

/** Quien destaca se gana un mote para toda la vida. Como mucho, uno nuevo al día en todo el mundo, a mediodía. */
export const nicknames: Rule = {
  name: 'nicknames',
  step(world, config) {
    if (world.step % STEPS_PER_DAY !== STEPS_PER_DAY / 2) return;
    const naming = nextNaming(world, config);
    if (!naming) return;
    const { person, by, merit, variant, cause } = naming;
    const event = recordEvent(world, { type: 'nickname', people: [person.id, by.id], cause, interest: 45 });
    person.nickname = { merit, variant, event };
  },
};
