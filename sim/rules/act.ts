import { ACTIONS } from '../actions/index.ts';
import { decide } from '../decision.ts';
import { isInfant } from '../family.ts';
import type { Rule } from './rule.ts';

const BY_NAME = new Map(ACTIONS.map((action) => [action.name, action]));

/** Cada uno sigue con lo que hacía y, si ha terminado, decide qué hacer ahora. */
export const act: Rule = {
  name: 'act',
  step(world, config) {
    for (const person of world.people) {
      if (isInfant(person, world.step, config)) continue;
      // Si la acción ya no existe en el código, se da por terminada.
      const current = person.activity === null ? undefined : BY_NAME.get(person.activity);
      if (current && !current.step(person, world, config)) continue;
      person.activity = null;
      decide(person, world, config, ACTIONS);
    }
  },
};
