import { momentAt } from '../clock.ts';
import { recordEvent } from '../events.ts';
import { isAdult } from '../family.ts';
import { isFireTime, nearestFire } from '../fires.ts';
import { distanceBetweenCells } from '../map.ts';
import type { Action } from './action.ts';

/** Encender una hoguera donde está, si se hace de noche, tiene leña, hay gente cerca y ningún fuego. */
export const lightFire: Action = {
  name: 'light-fire',
  evaluate(person, world, config) {
    const { minWood, spacing, companyRadius, lightScore, companyWeight } = config.fires;
    if (person.wood < minWood || !isFireTime(momentAt(world.step).hour, config)) return null;
    if (!isAdult(person, world.step, config)) return null;
    const { cell } = person;
    if ((nearestFire(world, cell)?.distance ?? Infinity) < spacing) return null;
    if (world.map.bushes.some((bush) => bush.cell === cell) || world.trees.some((tree) => tree.cell === cell)) return null;
    const company = world.people.filter(
      (other) => other !== person && distanceBetweenCells(world.map, cell, other.cell) <= companyRadius,
    ).length;
    if (company === 0) return null;
    return { score: lightScore + company * companyWeight, reasons: { wood: person.wood, company } };
  },
  start(person) {
    person.path = [];
  },
  step(person, world, config) {
    // Otra persona puede haberse adelantado.
    if ((nearestFire(world, person.cell)?.distance ?? Infinity) < config.fires.spacing) return true;
    world.fires.push({ cell: person.cell, fuel: person.wood * config.fires.stepsPerWood });
    person.wood = 0;
    if (!world.events.some(({ type }) => type === 'first-fire')) {
      recordEvent(world, { type: 'first-fire', people: [person.id], cause: null, interest: 95 });
    }
    return true;
  },
};
