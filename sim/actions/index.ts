import type { Action } from './action.ts';
import { arrive } from './arrive.ts';
import { buildHut } from './build-hut.ts';
import { eat } from './eat.ts';
import { gatherWood } from './gather-wood.ts';
import { goHome } from './go-home.ts';
import { hunt } from './hunt.ts';
import { lightFire } from './light-fire.ts';
import { rest } from './rest.ts';
import { searchFood } from './search-food.ts';
import { seekCompany } from './seek-company.ts';
import { shareFood } from './share-food.ts';
import { sleep } from './sleep.ts';
import { stroll } from './stroll.ts';
import { warmUp } from './warm-up.ts';

/** Único punto de registro de las acciones. */
export const ACTIONS: readonly Action[] = [
  arrive,
  buildHut,
  eat,
  gatherWood,
  goHome,
  hunt,
  lightFire,
  rest,
  searchFood,
  seekCompany,
  shareFood,
  sleep,
  stroll,
  warmUp,
];
