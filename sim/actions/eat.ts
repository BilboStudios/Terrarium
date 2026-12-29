import { takeFood } from '../bushes.ts';
import type { Action } from './action.ts';

/** Comer del arbusto en el que está, hasta saciarse o vaciarlo. */
export const eat: Action = {
  name: 'eat',
  evaluate(person, world, config) {
    const bush = world.map.bushes.find(({ cell }) => cell === person.cell);
    if (!bush || bush.food === 0 || person.hunger < config.eat.minHunger) return null;
    return { score: person.hunger + config.eat.bonus, reasons: { hunger: person.hunger, food: bush.food } };
  },
  start() {},
  step(person, world, config) {
    const bush = world.map.bushes.find(({ cell }) => cell === person.cell);
    if (!bush || !takeFood(bush)) return true;
    person.hunger = Math.max(0, person.hunger - config.eat.hungerPerFood);
    return person.hunger < config.eat.hungerPerFood / 2;
  },
};
