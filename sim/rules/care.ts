import { findPerson, isInfant } from '../family.ts';
import type { Person } from '../person.ts';
import { distanceBetween } from '../relations.ts';
import type { World } from '../world.ts';
import type { Rule } from './rule.ts';

/** Los bebés van en brazos de quien los cuida, que además les da de comer. Si se quedan solos, alguien los acoge. */
export const care: Rule = {
  name: 'care',
  step(world, config) {
    const { nurseHunger, nurseCost, adoptionRadius } = config.childhood;
    for (const baby of world.people) {
      if (!isInfant(baby, world.step, config)) {
        baby.carer = null;
        continue;
      }
      const carer =
        findPerson(world, baby.carer) ??
        findPerson(world, baby.mother) ??
        findPerson(world, baby.father) ??
        mostGenerousNearby(world, baby, adoptionRadius, (person) => !isInfant(person, world.step, config));
      baby.carer = carer?.id ?? null;
      if (!carer) continue;
      baby.cell = carer.cell;
      if (baby.hunger < nurseHunger || carer.hunger >= 100) continue;
      baby.hunger = 0;
      carer.hunger = Math.min(100, carer.hunger + nurseCost);
    }
  },
};

function mostGenerousNearby(
  world: World,
  baby: Person,
  radius: number,
  accepts: (person: Person) => boolean,
): Person | undefined {
  let best: Person | undefined;
  for (const person of world.people) {
    if (!accepts(person) || distanceBetween(world, baby, person) > radius) continue;
    if (!best || person.traits.generosity > best.traits.generosity) best = person;
  }
  return best;
}
