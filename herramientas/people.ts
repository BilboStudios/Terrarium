import { findEvent, type WorldEvent } from '../sim/events.ts';
import type { Person } from '../sim/person.ts';
import type { World } from '../sim/world.ts';
import { PERSON_VERSION, type PersonFile, type PersonRef } from '../web/person.ts';
import type { NewsItem } from '../web/recording.ts';

/** Sucesos que ya se cuentan como causa o consecuencia de otro. */
const TOLD_ELSEWHERE = new Set(['pregnancy', 'dispute', 'old-age']);
/** Solo están en la vida del protagonista: lo que siente y lo que caza. */
const OWN = new Set(['friendship', 'enmity', 'falling-out', 'reconciliation', 'hunt']);

export function toNews(world: World, event: WorldEvent, refs: ReadonlyMap<number, PersonRef>): NewsItem {
  const { step, type, people } = event;
  return {
    step,
    type,
    cause: causeOf(world, event),
    // En la llegada están todos: no hace falta nombrarlos.
    people: type === 'arrival' ? [] : people.flatMap((id) => refs.get(id) ?? []),
  };
}

/** Tipo de la causa. En una pelea se distingue si el protagonista la ganó, porque los dos se enfadan. */
function causeOf(world: World, { cause, people }: WorldEvent): string | null {
  if (cause === null) return null;
  const { type, people: involved } = findEvent(world, cause);
  return type === 'dispute' && involved[0] === people[0] ? 'won-dispute' : type;
}

export function peopleRefs(world: World): Map<number, PersonRef> {
  return new Map([...world.people, ...world.dead].map((person) => [person.id, toRef(world, person)]));
}

export function toRef(world: World, { id, sex, nickname, look }: Person): PersonRef {
  const ref: PersonRef = { id, sex, ...(look && { look }) };
  if (!nickname) return ref;
  const { merit, variant, event } = nickname;
  return { ...ref, nickname: { merit, variant, since: findEvent(world, event).step } };
}

/** La ficha de todos los que viven o han vivido. */
export function lifeStories(world: World): PersonFile[] {
  const refs = peopleRefs(world);
  const files = new Map<number, PersonFile>();
  const relatives = new Map<number, Set<number>>();
  const link = (a: number, b: number | null) => {
    if (b === null) return;
    for (const [from, to] of [[a, b], [b, a]] as const) relatives.set(from, (relatives.get(from) ?? new Set()).add(to));
  };
  for (const person of [...world.people, ...world.dead]) {
    const { id, bornAt, mother, father, traits } = person;
    link(id, mother);
    link(id, father);
    files.set(id, {
      version: PERSON_VERSION,
      ...toRef(world, person),
      bornAt,
      mother: refs.get(mother ?? 0) ?? null,
      father: refs.get(father ?? 0) ?? null,
      traits,
      events: [],
    });
  }

  const partners = new Map<number, number>();
  const dead = new Set<number>();
  for (const event of world.events) {
    if (TOLD_ELSEWHERE.has(event.type)) continue;
    const [first = 0, second = 0] = event.people;
    let concerned = event.people;
    if (OWN.has(event.type)) concerned = [first];
    if (event.type === 'couple') {
      partners.set(first, second);
      partners.set(second, first);
    } else if (event.type === 'separation') {
      partners.delete(first);
      partners.delete(second);
    } else if (event.type === 'death') {
      const partner = partners.get(first);
      concerned = [...new Set([first, ...(partner === undefined ? [] : [partner]), ...(relatives.get(first) ?? [])])];
      if (partner !== undefined) partners.delete(partner);
    }
    const news = toNews(world, event, refs);
    for (const id of concerned) {
      const file = files.get(id);
      // Un hijo puede nacer cuando su padre ya ha muerto, y sigue siendo su hijo.
      if (file && (!dead.has(id) || event.type === 'birth') && file.bornAt <= event.step) file.events.push(news);
    }
    if (event.type === 'death') dead.add(first);
  }
  return [...files.values()];
}
