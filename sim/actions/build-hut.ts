import { momentAt } from '../clock.ts';
import type { Config } from '../config.ts';
import { recordEvent } from '../events.ts';
import { isFireTime } from '../fires.ts';
import { findHutSite, isBuilt, ownHut } from '../huts.ts';
import { distanceBetweenCells } from '../map.ts';
import { findPath } from '../path.ts';
import type { Person } from '../person.ts';
import type { World } from '../world.ts';
import type { Action } from './action.ts';

/** Llevar la leña a la choza que construye con su pareja. Si aún no la han empezado, elige el sitio. */
export const buildHut: Action = {
  name: 'build-hut',
  evaluate(person, world, config) {
    const { minWood, buildScore, radius, woodNeeded } = config.huts;
    if (person.partner === null || person.wood < minWood || isFireTime(momentAt(world.step).hour, config)) return null;
    const hut = ownHut(world, person);
    if (hut && isBuilt(hut, config)) return null;
    const cell = hut?.cell ?? findHutSite(world, person.cell, config);
    if (cell === null || distanceBetweenCells(world.map, person.cell, cell) > radius) return null;
    return { score: buildScore, reasons: { wood: person.wood, missing: woodNeeded - (hut?.wood ?? 0) } };
  },
  start(person, world, config) {
    person.target = person.partner;
    const hut = ownHut(world, person) ?? startHut(person, world, config);
    person.path = (hut && findPath(world.map, person.cell, hut.cell)) ?? [];
  },
  step(person, world, config) {
    if (person.path.length > 0) return false;
    const hut = ownHut(world, person);
    const canWork = hut && hut.cell === person.cell && person.wood > 0 && !isBuilt(hut, config);
    if (canWork) {
      person.wood--;
      hut.wood++;
      if (isBuilt(hut, config)) {
        const first = !world.events.some(({ type }) => type === 'hut');
        const people = person.partner === null ? [person.id] : [person.id, person.partner];
        recordEvent(world, { type: 'hut', people, cause: null, interest: first ? 90 : 45 });
      } else if (person.wood > 0) return false;
    }
    person.target = null;
    return true;
  },
};

function startHut(person: Person, world: World, config: Config) {
  const cell = findHutSite(world, person.cell, config);
  if (cell === null) return null;
  const hut = { cell, wood: 0, owner: person.id };
  world.huts.push(hut);
  return hut;
}
