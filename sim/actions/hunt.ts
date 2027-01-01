import { type Animal, isPlentiful, nearestPrey } from '../animals.ts';
import { momentAt } from '../clock.ts';
import type { Config } from '../config.ts';
import { recordEvent } from '../events.ts';
import { isAdult } from '../family.ts';
import { isFireTime } from '../fires.ts';
import { distanceBetweenCells } from '../map.ts';
import { findPath } from '../path.ts';
import type { Person } from '../person.ts';
import { randomChance } from '../random.ts';
import type { World } from '../world.ts';
import type { Action } from './action.ts';

/** Perseguir de día al animal más cercano. Lo que sobra se reparte entre quienes están cerca y tienen hambre. */
export const hunt: Action = {
  name: 'hunt',
  evaluate(person, world, config) {
    const { minHunger, hungerWeight, courageWeight, distanceWeight, radius } = config.hunt;
    const { hunger } = person;
    if (hunger < minHunger || !isAdult(person, world.step, config) || isFireTime(momentAt(world.step).hour, config)) return null;
    const nearest = nearestPrey(world, person.cell, config);
    if (!nearest || nearest.distance > radius) return null;
    const { courage } = person.traits;
    const { distance } = nearest;
    const score = hunger * hungerWeight + courage * courageWeight - distance * distanceWeight;
    return { score, reasons: { hunger, courage, distance } };
  },
  start(person, world, config) {
    person.prey = nearestPrey(world, person.cell, config)?.animal.id ?? null;
    person.path = [];
  },
  step(person, world, config) {
    const animal = world.animals.find(({ id }) => id === person.prey);
    const tired = world.step - (person.decision?.step ?? 0) > config.hunt.maxSteps;
    // Otros pueden haber cazado entretanto y no quedar suficientes.
    if (animal && !tired && isPlentiful(world, animal.species, config)) {
      const caught =
        distanceBetweenCells(world.map, person.cell, animal.cell) <= config.hunt.reach &&
        randomChance(world.random, config.hunt.catchChance[animal.species]);
      if (!caught) {
        if (person.path.at(-1) !== animal.cell) person.path = findPath(world.map, person.cell, animal.cell) ?? [];
        return false;
      }
      share(person, animal, world, config);
    }
    person.prey = null;
    person.path = [];
    return true;
  },
};

/** Come quien lo ha cazado y después los que más hambre tienen alrededor. */
function share(hunter: Person, animal: Animal, world: World, config: Config): void {
  const { portions, hungerPerPortion, shareRadius, shareMinHunger } = config.hunt;
  world.animals = world.animals.filter((other) => other !== animal);
  const guests = world.people
    .filter(
      (person) =>
        person !== hunter &&
        person.hunger >= shareMinHunger &&
        distanceBetweenCells(world.map, person.cell, hunter.cell) <= shareRadius,
    )
    .sort((a, b) => b.hunger - a.hunger || a.id - b.id)
    .slice(0, portions[animal.species] - 1);
  for (const person of [hunter, ...guests]) person.hunger = Math.max(0, person.hunger - hungerPerPortion);
  // Un conejo es la comida de un día cualquiera, como unas bayas: no se apunta.
  if (animal.species !== 'deer') return;
  const first = !world.events.some(({ type }) => type === 'hunt');
  recordEvent(world, {
    type: 'hunt',
    people: [hunter, ...guests].map(({ id }) => id),
    cause: null,
    interest: first ? 75 : 42,
  });
}
