import { growBush } from '../bushes.ts';
import type { Rule } from './rule.ts';

export const growBushes: Rule = {
  name: 'grow-bushes',
  step(world, config) {
    for (const bush of world.map.bushes) growBush(bush, config.bushes);
  },
};
