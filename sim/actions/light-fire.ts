import { momentAt } from '../clock.ts';
import { recordEvent } from '../events.ts';
import type { Config } from '../config.ts';
import { isAdult } from '../family.ts';
import { isFireTime, nearestFire } from '../fires.ts';
import { distanceBetweenCells, isWalkable, neighbours } from '../map.ts';
import type { Person } from '../person.ts';
import type { World } from '../world.ts';
import type { Action } from './action.ts';

/** Encender una hoguera a su lado, si se hace de noche, tiene leña, hay gente cerca y ningún fuego. */
export const lightFire: Action = {
  name: 'light-fire',
  evaluate(person, world, config) {
    const { minWood, spacing, companyRadius, lightScore, companyWeight } = config.fires;
    if (person.wood < minWood || !isFireTime(momentAt(world.step).hour, config)) return null;
    if (!isAdult(person, world.step, config)) return null;
    const { cell } = person;
    if ((nearestFire(world, cell)?.distance ?? Infinity) < spacing || firePlace(person, world, config) === null) return null;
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
    const cell = firePlace(person, world, config);
    if (cell === null) return true;
    world.fires.push({ cell, fuel: person.wood * config.fires.stepsPerWood });
    person.wood = 0;
    if (!world.events.some(({ type }) => type === 'first-fire')) {
      recordEvent(world, { type: 'first-fire', people: [person.id], cause: null, interest: 95 });
    }
    return true;
  },
};

/** Una casilla despejada a su lado y lejos de otros fuegos. */
function firePlace(person: Person, world: World, config: Config): number | null {
  const { map, trees, huts } = world;
  const place = neighbours(map.width, map.height, person.cell).find(
    (cell) =>
      isWalkable(map, cell) &&
      ![...map.bushes, ...trees].some((plant) => plant.cell === cell) &&
      !huts.some((hut) => distanceBetweenCells(map, cell, hut.cell) <= 1) &&
      (nearestFire(world, cell)?.distance ?? Infinity) >= config.fires.spacing,
  );
  return place ?? null;
}
