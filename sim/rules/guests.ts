import { STEPS_PER_DAY } from '../clock.ts';
import { createAdult } from '../person.ts';
import { enterFromOutside } from './arrival.ts';
import type { Rule } from './rule.ts';

/** Los habitantes que pide la gente llegan de uno en uno, por orden y mientras haya sitio. Mientras no espera nadie, no gasta azar. */
export const guests: Rule = {
  name: 'guests',
  step(world, config) {
    const { crowd, maxAlive, minAge, maxAge, arrivalHour } = config.guests;
    if (world.step % STEPS_PER_DAY !== (arrivalHour * STEPS_PER_DAY) / 24) return;
    const next = world.guests.find(
      ({ person, notBefore, withdrawnAt }) =>
        person === null && notBefore <= world.step && (withdrawnAt === null || world.step < withdrawnAt),
    );
    if (!next || world.people.length === 0 || world.people.length >= crowd) return;
    const arrived = new Set(world.guests.map(({ person }) => person));
    if (world.people.filter(({ id }) => arrived.has(id)).length >= maxAlive) return;
    enterFromOutside(world, (cell) => {
      const person = createAdult(world.random, { id: world.nextPersonId++, step: world.step, minAge, maxAge }, () => cell);
      next.person = person.id;
      return [{ ...person, sex: next.sex, traits: { ...next.traits }, look: { ...next.look } }];
    });
  },
};
