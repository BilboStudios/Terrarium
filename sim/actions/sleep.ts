import { momentAt } from '../clock.ts';
import type { Action } from './action.ts';

/** Dormir donde está. De noche basta con algo de cansancio; de día hay que estar agotado. */
export const sleep: Action = {
  name: 'sleep',
  evaluate(person, world, config) {
    const { nightStart, nightEnd, minTirednessAtNight, minTirednessByDay, nightBonus } = config.sleep;
    const { hour } = momentAt(world.step);
    const night = hour >= nightStart || hour < nightEnd;
    const { tiredness } = person;
    if (tiredness < (night ? minTirednessAtNight : minTirednessByDay)) return null;
    return { score: tiredness + (night ? nightBonus : 0), reasons: { tiredness, night: night ? 1 : 0 } };
  },
  start(person) {
    person.path = [];
  },
  step(person, _world, config) {
    person.tiredness = Math.max(0, person.tiredness - config.sleep.recoveryPerStep);
    // El hambre extrema despierta, salvo a quien no se tiene en pie.
    const wokenByHunger = person.hunger >= 100 && person.tiredness < config.sleep.minTirednessByDay / 2;
    return person.tiredness === 0 || wokenByHunger;
  },
};
