import { STEPS_PER_HOUR } from '../clock.ts';
import { changeAffinity, distanceBetween, isAwake, naturalAffinity, relationWith } from '../relations.ts';
import type { Rule } from './rule.ts';

/** Quienes pasan tiempo cerca se van conociendo. Se mira una vez por hora. */
export const coexist: Rule = {
  name: 'coexist',
  step(world, config) {
    if (world.step % STEPS_PER_HOUR !== 0) return;
    const { nearby, familiarity } = config.relations;
    const awake = world.people.filter(isAwake);
    for (const from of awake) {
      for (const to of awake) {
        if (from === to || distanceBetween(world, from, to) > nearby) continue;
        const current = relationWith(from, to.id)?.affinity ?? 0;
        changeAffinity(world, config, from, to, (naturalAffinity(from, to, config) - current) * familiarity, null);
      }
    }
  },
};
