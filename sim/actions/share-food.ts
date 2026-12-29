import { takeFood } from '../bushes.ts';
import type { Config } from '../config.ts';
import type { Person } from '../person.ts';
import { affinityWith, changeAffinity, distanceBetween, isAwake } from '../relations.ts';
import type { World } from '../world.ts';
import type { Action } from './action.ts';

/** Dar comida del arbusto en el que está a alguien cercano con hambre. A quién, depende de cómo le caiga. */
export const shareFood: Action = {
  name: 'share-food',
  evaluate(person, world, config) {
    if (person.hunger > config.shareFood.maxOwnHunger || !bushWithFood(person, world)) return null;
    const best = bestCandidate(person, world, config);
    if (!best) return null;
    const { generosity } = person.traits;
    return { score: best.score, reasons: { generosity, affinity: best.affinity, hunger: best.other.hunger } };
  },
  start(person, world, config) {
    person.target = bestCandidate(person, world, config)?.other.id ?? null;
  },
  step(person, world, config) {
    const other = world.people.find(({ id }) => id === person.target);
    person.target = null;
    const bush = bushWithFood(person, world);
    if (!other || !bush || distanceBetween(world, person, other) > config.shareFood.radius || !takeFood(bush)) return true;
    const { gratitude } = config.shareFood;
    const people = [person.id, other.id];
    changeAffinity(world, config, other, person, gratitude, {
      type: 'shared-food',
      people,
      cause: other.starving?.event ?? null,
      interest: other.starving ? 45 : 15,
    });
    changeAffinity(world, config, person, other, gratitude / 4, null);
    other.hunger = Math.max(0, other.hunger - config.eat.hungerPerFood);
    return true;
  },
};

function bushWithFood(person: Person, world: World) {
  return world.map.bushes.find(({ cell, food }) => cell === person.cell && food > 0);
}

function bestCandidate(person: Person, world: World, config: Config) {
  const { radius, minHunger, generosityWeight, affinityWeight, hungerWeight } = config.shareFood;
  let best: { other: Person; affinity: number; score: number } | null = null;
  for (const other of world.people) {
    if (other === person || other.hunger < minHunger || !isAwake(other)) continue;
    if (distanceBetween(world, person, other) > radius) continue;
    const affinity = affinityWith(person, other.id);
    const score =
      person.traits.generosity * generosityWeight + affinity * affinityWeight + other.hunger * hungerWeight;
    if (!best || score > best.score) best = { other, affinity, score };
  }
  return best;
}
