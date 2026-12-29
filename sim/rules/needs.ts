import { type NewEvent, recordEvent } from '../events.ts';
import { die, isInfant } from '../family.ts';
import type { Person } from '../person.ts';
import type { Rule } from './rule.ts';

/** El hambre y el cansancio suben con el tiempo. Quien pasa demasiado sin comer nada, muere. */
export const needs: Rule = {
  name: 'needs',
  step(world, config) {
    const { hungerPerStep, hungerWhileAsleep, tirednessPerStep, dangerSteps, starvationSteps } = config.needs;
    const starved: Person[] = [];
    for (const person of world.people) {
      const asleep = person.activity === 'sleep';
      person.hunger = Math.min(100, person.hunger + hungerPerStep * (asleep ? hungerWhileAsleep : 1));
      // A los bebés no les afecta el cansancio: duermen en brazos.
      if (!asleep && !isInfant(person, world.step, config)) person.tiredness = Math.min(100, person.tiredness + tirednessPerStep);

      if (person.hunger < 100) {
        person.starving = null;
      } else if (person.starving === null) {
        person.starving = { since: world.step, event: null };
      } else {
        const elapsed = world.step - person.starving.since;
        if (elapsed >= dangerSteps && person.starving.event === null) {
          const event: NewEvent = { type: 'starving', people: [person.id], cause: null, interest: 30 };
          person.starving.event = recordEvent(world, event);
        }
        if (elapsed >= starvationSteps) starved.push(person);
      }
    }
    for (const person of starved) if (person.starving?.event) die(world, person, person.starving.event);
  },
};
