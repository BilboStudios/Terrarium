import { momentAt } from '../clock.ts';
import { homeOf } from '../huts.ts';
import { distanceBetweenCells } from '../map.ts';
import { findPath } from '../path.ts';
import type { Action } from './action.ts';

/** Volver a la choza de la familia para dormir en ella, ya cenado. */
export const goHome: Action = {
  name: 'go-home',
  evaluate(person, world, config) {
    const { nightStart, nightEnd, minTirednessAtNight } = config.sleep;
    const { hour } = momentAt(world.step);
    if ((hour < nightStart && hour >= nightEnd) || person.tiredness < minTirednessAtNight) return null;
    if (person.hunger > config.huts.maxHunger) return null;
    const home = homeOf(world, person, config);
    if (!home || home.cell === person.cell) return null;
    const distance = distanceBetweenCells(world.map, person.cell, home.cell);
    if (distance > config.huts.radius) return null;
    return { score: person.tiredness + config.huts.homeBonus, reasons: { tiredness: person.tiredness, distance } };
  },
  start(person, world, config) {
    const home = homeOf(world, person, config);
    person.path = (home && findPath(world.map, person.cell, home.cell)) ?? [];
  },
  step: (person) => person.path.length === 0,
};
