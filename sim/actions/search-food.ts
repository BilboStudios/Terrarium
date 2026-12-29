import type { Bush } from '../map.ts';
import { findPath } from '../path.ts';
import type { Person } from '../person.ts';
import type { World } from '../world.ts';
import type { Action } from './action.ts';

/** Ir hasta el arbusto con comida más cercano. */
export const searchFood: Action = {
  name: 'search-food',
  evaluate(person, world, config) {
    if (person.hunger < config.searchFood.minHunger) return null;
    const nearest = nearestFood(person, world);
    if (!nearest || nearest.distance === 0) return null;
    const { hunger } = person;
    const { distance } = nearest;
    const score = Math.max(hunger - distance * config.searchFood.distanceWeight, 1);
    return { score, reasons: { hunger, distance } };
  },
  start(person, world) {
    const nearest = nearestFood(person, world);
    person.path = (nearest && findPath(world.map, person.cell, nearest.bush.cell)) ?? [];
  },
  step: (person) => person.path.length === 0,
};

/** Distancia en línea recta, contando las diagonales como un paso. */
function nearestFood(person: Person, world: World): { bush: Bush; distance: number } | null {
  const { width, bushes } = world.map;
  const x = person.cell % width;
  const y = Math.floor(person.cell / width);
  let nearest: { bush: Bush; distance: number } | null = null;
  for (const bush of bushes) {
    if (bush.food === 0) continue;
    const distance = Math.max(Math.abs((bush.cell % width) - x), Math.abs(Math.floor(bush.cell / width) - y));
    if (!nearest || distance < nearest.distance) nearest = { bush, distance };
  }
  return nearest;
}
