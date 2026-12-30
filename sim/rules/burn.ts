import type { Rule } from './rule.ts';

/** Las hogueras gastan su leña y, cuando no queda, se apagan. */
export const burn: Rule = {
  name: 'burn',
  step(world) {
    if (world.fires.length === 0) return;
    for (const fire of world.fires) fire.fuel--;
    world.fires = world.fires.filter(({ fuel }) => fuel > 0);
  },
};
