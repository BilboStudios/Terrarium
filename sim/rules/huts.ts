import { STEPS_PER_DAY } from '../clock.ts';
import type { Config } from '../config.ts';
import { findPerson, isAdult } from '../family.ts';
import { isBuilt } from '../huts.ts';
import type { World } from '../world.ts';
import type { Rule } from './rule.ts';

/** Una vez al día: las chozas pasan a la familia de quien muere, y las que nadie cuida se van cayendo. */
export const huts: Rule = {
  name: 'huts',
  step(world, config) {
    if (world.step % STEPS_PER_DAY !== 0 || world.huts.length === 0) return;
    for (const hut of world.huts) {
      if (hut.owner !== null && !findPerson(world, hut.owner)) hut.owner = heirOf(world, hut.owner, config);
      const owner = findPerson(world, hut.owner);
      // Una a medio hacer solo sigue adelante en pareja.
      if (!owner || (!isBuilt(hut, config) && owner.partner === null)) hut.wood--;
    }
    world.huts = world.huts.filter(({ wood }) => wood >= 0);
  },
};

/** Quien estaba en pareja con el dueño al morir o, si no, el mayor de sus hijos adultos, si no tienen ya choza. */
function heirOf(world: World, owner: number, config: Config): number | null {
  const partner = world.dead.find(({ id }) => id === owner)?.partner ?? null;
  const children = world.people.filter(
    (person) => (person.mother === owner || person.father === owner) && isAdult(person, world.step, config),
  );
  const heir = [findPerson(world, partner), ...children].find(
    (person) => person && !world.huts.some((hut) => hut.owner === person.id),
  );
  return heir?.id ?? null;
}
