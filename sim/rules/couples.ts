import { STEPS_PER_DAY, STEPS_PER_YEAR } from '../clock.ts';
import { recordEvent } from '../events.ts';
import { findPerson, isAdult, isCloseFamily } from '../family.ts';
import type { Person } from '../person.ts';
import { affinityWith } from '../relations.ts';
import type { Rule } from './rule.ts';

/** Parejas que pueden tener hijos: se forman entre adultos de edad parecida que se gustan, y se rompen si uno deja de querer. Una vez al día. */
export const couples: Rule = {
  name: 'couples',
  step(world, config) {
    if (world.step % STEPS_PER_DAY !== 0) return;
    const { minAffinity, maxAgeGap, breakAffinity } = config.couples;
    for (const person of world.people) {
      const partner = findPerson(world, person.partner);
      if (!partner || affinityWith(person, partner.id) >= breakAffinity) continue;
      person.partner = null;
      partner.partner = null;
      recordEvent(world, { type: 'separation', people: [person.id, partner.id], cause: null, interest: 50 });
    }
    const single = world.people.filter((person) => person.partner === null && isAdult(person, world.step, config));
    for (const woman of single) {
      if (woman.sex !== 'female') continue;
      let best: { man: Person; affinity: number } | null = null;
      for (const man of single) {
        if (man.sex !== 'male' || man.partner !== null || isCloseFamily(woman, man)) continue;
        if (Math.abs(woman.bornAt - man.bornAt) > maxAgeGap * STEPS_PER_YEAR) continue;
        // Cuenta lo que siente el menos convencido de los dos.
        const affinity = Math.min(affinityWith(woman, man.id), affinityWith(man, woman.id));
        if (affinity >= minAffinity && (!best || affinity > best.affinity)) best = { man, affinity };
      }
      if (!best) continue;
      woman.partner = best.man.id;
      best.man.partner = woman.id;
      recordEvent(world, { type: 'couple', people: [woman.id, best.man.id], cause: null, interest: 45 });
    }
  },
};
