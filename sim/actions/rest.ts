import { randomChance } from '../random.ts';
import type { Action } from './action.ts';

/** Quedarse un rato donde está. Siempre es posible, así que nadie se queda sin nada que hacer. */
export const rest: Action = {
  name: 'rest',
  evaluate: (_person, _world, config) => ({ score: config.rest.score, reasons: {} }),
  start() {},
  step: (_person, world, config) => randomChance(world.random, config.rest.endChance),
};
