// La vida de una persona, tal como se publica en un archivo por habitante, y cómo estaba en un momento dado.
import type { NewsItem } from './recording.ts';

export const PERSON_VERSION = 1;

/** Posición de cada color en su paleta. */
export interface Look {
  skin: number;
  hair: number;
  clothes: number;
}

export interface PersonRef {
  id: number;
  sex: 'female' | 'male';
  /** Su mote y el paso desde el que lo tiene. Falta si no se ha ganado ninguno. */
  nickname?: { merit: string; variant: number; since: number };
  /** Falta si no lo ha elegido nadie. */
  look?: Look;
}

export interface PersonFile extends PersonRef {
  version: typeof PERSON_VERSION;
  /** Es negativo si nació antes de que empezara el mundo. */
  bornAt: number;
  /** Null si llegó de fuera y no se sabe. */
  mother: PersonRef | null;
  father: PersonRef | null;
  /** De 0 a 100. */
  traits: { sociability: number; generosity: number; courage: number; temper: number };
  /**
   * Lo que ha vivido, por orden. Puede incluir sucesos que todavía no se pueden enseñar.
   * De lo que siente por otros solo están sus propios sentimientos, no los de los demás hacia esta persona.
   */
  events: NewsItem[];
}

export const personFile = (id: number): string => `person-${id}.json`;

export function parsePerson(data: unknown): PersonFile {
  const person = data as PersonFile;
  if (person?.version !== PERSON_VERSION) throw new Error('Esta ficha no se puede leer');
  return person;
}

export interface Life {
  partner: PersonRef | null;
  children: PersonRef[];
  friends: PersonRef[];
  enemies: PersonRef[];
  death: NewsItem | null;
  /** Lo vivido hasta ese momento. */
  events: NewsItem[];
}

/** Paso en el que llegó de fuera, o -Infinity si ya estaba o nació aquí. */
function arrivalOf({ id, events }: PersonFile): number {
  const arrival = events.find(({ type, people }) => type === 'strangers' && people.some((person) => person.id === id));
  return arrival?.step ?? -Infinity;
}

/** Reconstruye cómo era su vida en un paso del mundo. Null si todavía no había nacido o llegado. */
export function lifeAt(person: PersonFile, step: number): Life | null {
  if (person.bornAt > step || arrivalOf(person) > step) return null;
  const events = person.events.filter((event) => event.step <= step);
  const bonds = new Map<number, { type: string; other: PersonRef }>();
  const life: Life = { partner: null, children: [], friends: [], enemies: [], death: null, events };
  for (const event of events) {
    const { type, people } = event;
    const [first, second] = people;
    if (!first) continue;
    if (type === 'couple') life.partner = (first.id === person.id ? second : first) ?? null;
    else if (type === 'separation') life.partner = null;
    else if (type === 'birth' && first.id !== person.id) life.children.push(first);
    else if (type === 'death' && first.id === person.id) life.death = event;
    else if (type === 'death' && first.id === life.partner?.id) life.partner = null;
    else if (second && ['friendship', 'enmity', 'falling-out', 'reconciliation'].includes(type)) {
      bonds.set(second.id, { type, other: second });
    }
  }
  for (const { type, other } of bonds.values()) {
    if (type === 'friendship') life.friends.push(other);
    if (type === 'enmity') life.enemies.push(other);
  }
  return life;
}
