import type { Config } from './config.ts';
import { type NewEvent, recordEvent } from './events.ts';
import { isCloseFamily } from './family.ts';
import type { Person } from './person.ts';
import type { World } from './world.ts';

/** Lo que alguien siente por otra persona. No tiene por qué ser mutuo. */
export interface Relation {
  person: number;
  /** De -100 (la odia) a 100 (la adora). */
  affinity: number;
  bond: 'friend' | 'enemy' | null;
}

export function relationWith(from: Person, to: number): Relation | undefined {
  return from.relations.find(({ person }) => person === to);
}

export function affinityWith(from: Person, to: number): number {
  return relationWith(from, to)?.affinity ?? 0;
}

/**
 * Cambia lo que `from` siente por `to`. Si con ello empieza o acaba una amistad o una enemistad, lo registra.
 * `because` es lo ocurrido entre ellos: solo se apunta si ha tenido consecuencias, para no llenar el registro.
 */
export function changeAffinity(
  world: World,
  config: Config,
  from: Person,
  to: Person,
  change: number,
  because: NewEvent | null,
): void {
  let relation = relationWith(from, to.id);
  if (!relation) {
    relation = { person: to.id, affinity: 0, bond: null };
    from.relations.push(relation);
  }
  relation.affinity = Math.min(100, Math.max(-100, relation.affinity + change));

  const { bondStart, bondEnd } = config.relations;
  const { affinity, bond } = relation;
  const people = [from.id, to.id];
  const cause = () => because && recordEvent(world, because);
  if (bond !== 'friend' && affinity >= bondStart) {
    relation.bond = 'friend';
    recordEvent(world, { type: 'friendship', people, cause: cause(), interest: 25 });
  } else if (bond !== 'enemy' && affinity <= -bondStart) {
    relation.bond = 'enemy';
    recordEvent(world, { type: 'enmity', people, cause: cause(), interest: 40 });
  } else if (bond === 'friend' && affinity < bondEnd) {
    relation.bond = null;
    recordEvent(world, { type: 'falling-out', people, cause: cause(), interest: 45 });
  } else if (bond === 'enemy' && affinity > -bondEnd) {
    relation.bond = null;
    recordEvent(world, { type: 'reconciliation', people, cause: cause(), interest: 45 });
  }
}

/** Lo que `from` acaba sintiendo por `to` con el trato diario: depende del carácter de ambos y de su química. */
export function naturalAffinity(from: Person, to: Person, config: Config): number {
  const { sociability } = from.traits;
  const { temper, generosity } = to.traits;
  const character = (sociability - 50) * 0.4 - (temper - 50) * 0.5 + (generosity - 50) * 0.3;
  const { partnerBonus, familyBonus } = config.couples;
  const closeness = (from.partner === to.id ? partnerBonus : 0) + (isCloseFamily(from, to) ? familyBonus : 0);
  return Math.min(90, Math.max(-90, character + chemistry(from.id, to.id) * 40 + closeness));
}

/** Entre -1 y 1, siempre igual para la misma pareja y distinta en cada sentido. */
function chemistry(from: number, to: number): number {
  let h = Math.imul(from, 374761393) + Math.imul(to, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 31 - 1;
}

/** Casillas entre dos personas, contando las diagonales como un paso. */
export function distanceBetween(world: World, a: Person, b: Person): number {
  const { width } = world.map;
  const dx = Math.abs((a.cell % width) - (b.cell % width));
  const dy = Math.abs(Math.floor(a.cell / width) - Math.floor(b.cell / width));
  return Math.max(dx, dy);
}

export function isAwake(person: Person): boolean {
  return person.activity !== 'sleep';
}
