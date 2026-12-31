import type { Config } from './config.ts';
import type { WorldEvent } from './events.ts';
import { isInfant } from './family.ts';
import { ageInYears, type Person } from './person.ts';
import type { World } from './world.ts';

/** Motivos para ganarse un mote, del más raro al más común. Cada uno tiene su umbral en la configuración. */
export const MERITS = [
  /** Encendió la primera hoguera, terminó la primera choza o fue el primer nacimiento de este mundo. */
  'fire',
  'roof',
  'firstborn',
  /** Corrió peligro por hambre y lo cuenta. */
  'bones',
  'kids',
  'breakups',
  'gifts',
  'forgiving',
  'old',
  /** Peleas por comida que ha ganado y que ha perdido. */
  'fights',
  'losses',
  /** Personas distintas que le han cogido cariño o manía. */
  'loved',
  'hated',
] as const;
export type Merit = (typeof MERITS)[number];

export interface Nickname {
  merit: Merit;
  /** Cada motivo da para varios motes, para que dos personas vivas no compartan el mismo. */
  variant: number;
  /** Suceso en el que se lo pusieron. */
  event: number;
}

interface Score {
  count: number;
  /** Último suceso que cuenta para este motivo. */
  event: number | null;
}

/** Cuánto lleva cada habitante de cada motivo, según el registro. */
function tally(world: World): Map<Merit, Map<number, Score>> {
  const scores = new Map<Merit, Map<number, Score>>(MERITS.map((merit) => [merit, new Map()]));
  const add = (merit: Merit, person: number | undefined, { id }: WorldEvent) => {
    const byPerson = scores.get(merit);
    if (person === undefined || !byPerson) return;
    const score = byPerson.get(person) ?? { count: 0, event: null };
    byPerson.set(person, { count: score.count + 1, event: id });
  };
  const seen = new Set<string>();
  /** Solo cuenta la primera vez que pasa algo así. */
  const once = (key: string) => !seen.has(key) && Boolean(seen.add(key));
  for (const event of world.events) {
    const { type, people } = event;
    const [a, b, c] = people;
    if (type === 'first-fire') add('fire', a, event);
    else if (type === 'hut' && once('hut')) add('roof', a, event);
    else if (type === 'starving') add('bones', a, event);
    else if (type === 'separation') add('breakups', a, event);
    else if (type === 'shared-food') add('gifts', a, event);
    else if (type === 'reconciliation') add('forgiving', a, event);
    else if (type === 'friendship' && once(`${a}+${b}`)) add('loved', b, event);
    else if (type === 'enmity' && once(`${a}-${b}`)) add('hated', b, event);
    else if (type === 'dispute') {
      add('fights', a, event);
      add('losses', b, event);
    } else if (type === 'birth') {
      if (once('birth')) add('firstborn', a, event);
      add('kids', b, event);
      add('kids', c, event);
    }
  }
  return scores;
}

export interface Naming {
  person: Person;
  by: Person;
  merit: Merit;
  variant: number;
  cause: number | null;
}

/** El siguiente mote que se ha ganado alguien, si hay alguno. No modifica nada. */
export function nextNaming(world: World, config: Config): Naming | null {
  const { variants, needed } = config.nicknames;
  const candidates = world.people.filter(
    (person) => person.nickname === null && person.starving === null && !isInfant(person, world.step, config),
  );
  if (candidates.length === 0) return null;
  const scores = tally(world);
  for (const merit of MERITS) {
    const taken = new Set(world.people.flatMap(({ nickname }) => (nickname?.merit === merit ? [nickname.variant] : [])));
    const variant = Array.from({ length: variants }, (_, i) => i).find((i) => !taken.has(i));
    if (variant === undefined) continue;
    const scoreOf = (person: Person): Score =>
      merit === 'old'
        ? { count: ageInYears(person, world.step), event: null }
        : (scores.get(merit)?.get(person.id) ?? { count: 0, event: null });
    let best: { person: Person; by: Person; score: Score } | null = null;
    for (const person of candidates) {
      const score = scoreOf(person);
      if (score.count < needed[merit] || (best && score.count <= best.score.count)) continue;
      const by = whoNames(world, person);
      if (by) best = { person, by, score };
    }
    if (best) return { person: best.person, by: best.by, merit, variant, cause: best.score.event };
  }
  return null;
}

/** Se lo pone quien más siente por esa persona, para bien o para mal. */
function whoNames(world: World, person: Person): Person | null {
  let best: { other: Person; strength: number } | null = null;
  for (const other of world.people) {
    const affinity = other.relations.find((relation) => relation.person === person.id)?.affinity;
    if (affinity === undefined || other === person) continue;
    if (!best || Math.abs(affinity) > best.strength) best = { other, strength: Math.abs(affinity) };
  }
  return best?.other ?? null;
}
