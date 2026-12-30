import type { Rule } from './rule.ts';

/** A los árboles les vuelven a salir ramas. */
export const growTrees: Rule = {
  name: 'grow-trees',
  step(world, config) {
    const { maxWood, stepsPerWood } = config.trees;
    for (const tree of world.trees) {
      if (tree.wood >= maxWood) continue;
      tree.growth++;
      if (tree.growth < stepsPerWood) continue;
      tree.wood++;
      tree.growth = 0;
    }
  },
};
