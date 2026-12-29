import type { Config } from '../config.ts';
import { findPath } from '../path.ts';
import type { Person } from '../person.ts';
import { randomChance } from '../random.ts';
import { affinityWith, distanceBetween, isAwake } from '../relations.ts';
import type { World } from '../world.ts';
import type { Action } from './action.ts';

/** Acercarse un rato a quien mejor le cae de los que tiene cerca. */
export const seekCompany: Action = {
  name: 'seek-company',
  evaluate(person, world, config) {
    const best = favourite(person, world, config);
    if (!best) return null;
    const { score, sociabilityWeight, affinityWeight } = config.seekCompany;
    const { sociability } = person.traits;
    return {
      score: score + sociability * sociabilityWeight + best.affinity * affinityWeight,
      reasons: { sociability, affinity: best.affinity },
    };
  },
  start(person, world, config) {
    const other = favourite(person, world, config)?.other;
    person.target = other?.id ?? null;
    // Se queda en la casilla de al lado.
    person.path = (other && findPath(world.map, person.cell, other.cell)?.slice(0, -1)) ?? [];
  },
  step(person, world, config) {
    if (person.path.length > 0 || !randomChance(world.random, config.seekCompany.endChance)) return false;
    person.target = null;
    return true;
  },
};

function favourite(person: Person, world: World, config: Config): { other: Person; affinity: number } | null {
  const { radius, minAffinity } = config.seekCompany;
  let best: { other: Person; affinity: number } | null = null;
  for (const other of world.people) {
    if (other === person || !isAwake(other) || distanceBetween(world, person, other) > radius) continue;
    const affinity = affinityWith(person, other.id);
    if (affinity >= minAffinity && (!best || affinity > best.affinity)) best = { other, affinity };
  }
  return best;
}
