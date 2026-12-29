import { recordEvent } from '../events.ts';
import type { Person } from '../person.ts';
import type { World } from '../world.ts';
import type { Rule } from './rule.ts';

/** El hambre y el cansancio suben con el tiempo. Quien pasa demasiado sin comer nada, muere. */
export const needs: Rule = {
  name: 'needs',
  step(world, config) {
    const { hungerPerStep, hungerWhileAsleep, tirednessPerStep, starvationSteps } = config.needs;
    const starved: Person[] = [];
    for (const person of world.people) {
      const asleep = person.activity === 'sleep';
      person.hunger = Math.min(100, person.hunger + hungerPerStep * (asleep ? hungerWhileAsleep : 1));
      if (!asleep) person.tiredness = Math.min(100, person.tiredness + tirednessPerStep);

      if (person.hunger < 100) {
        person.starving = null;
      } else if (person.starving === null) {
        const event = recordEvent(world, { type: 'starving', people: [person.id], cause: null, interest: 30 });
        person.starving = { since: world.step, event };
      } else if (world.step - person.starving.since >= starvationSteps) {
        starved.push(person);
      }
    }
    for (const person of starved) die(world, person, person.starving?.event ?? null);
  },
};

function die(world: World, person: Person, cause: number | null): void {
  recordEvent(world, { type: 'death', people: [person.id], cause, interest: 80 });
  world.people = world.people.filter((other) => other !== person);
  world.dead.push({ ...person, path: [], diedAt: world.step });
}
