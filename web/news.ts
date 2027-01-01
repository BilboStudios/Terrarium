import { contract, MERIT_REASONS, nameOf, nicknameOf, numberOf, upperFirst } from './names.ts';
import type { NewsItem } from './recording.ts';
import type { Language } from './texts.ts';

/** Un participante con todo lo que hace falta para nombrarlo. */
interface Participant {
  male: boolean;
  name: string;
  /** Solo para contar cómo ganó su mote. */
  number: string;
  nickname: string;
  reason: string;
}
type Phrases = Record<string, (people: ReadonlyArray<Participant>, cause: string | null) => string>;

const el = (person: Participant | undefined) => person?.name ?? 'alguien';

const es: Phrases = {
  arrival: () => 'Llega un grupo de desconocidos',
  strangers: (people) => {
    const kind = people.every(({ male }) => !male) ? 'forastera' : 'forastero';
    const names = people.map(el);
    if (names.length === 1) return `Llega ${kind === 'forastera' ? 'una' : 'un'} ${kind}: ${names[0]}`;
    return `Llegan ${names.length === 2 ? 'dos' : names.length === 3 ? 'tres' : names.length} ${kind}s: ${names.slice(0, -1).join(', ')} y ${names.at(-1)}`;
  },
  'first-fire': ([a]) => `${el(a)} enciende la primera hoguera`,
  hut: ([a, b]) => `${el(a)}${b ? ` y ${el(b)} estrenan` : ' estrena'} choza`,
  hunt: ([a, ...guests]) =>
    `${el(a)} caza un ciervo${guests.length === 0 ? '' : guests.length === 1 ? ` y lo comparte con ${el(guests[0])}` : ` y comen ${guests.length + 1}`}`,
  nickname: ([a, b]) => `${el(b)} le pone mote a ${a?.number}: «${a?.nickname}», ${a?.reason}`,
  birth: ([a, b, c]) => `Nace ${el(a)}, ${a?.male ? 'hijo' : 'hija'} de ${el(b)} y de ${el(c)}`,
  death: ([a], cause) => `Muere ${el(a)}${cause === 'old-age' ? ', de vejez' : cause === 'starving' ? ', de hambre' : ''}`,
  couple: ([a, b]) => `${el(a)} y ${el(b)} ya son pareja`,
  separation: ([a, b]) => `${el(a)} deja a ${el(b)}`,
  'shared-food': ([a, b]) => `${el(a)} da de comer a ${el(b)}, que pasaba hambre`,
  starving: ([a]) => `${el(a)} pasa tanta hambre que corre peligro`,
  friendship: ([a, b]) => `${el(a)} considera ${b?.male ? 'amigo' : 'amiga'} a ${el(b)}`,
  enmity: ([a, b], cause) => `${el(a)} no soporta a ${el(b)}${cause === 'dispute' ? ': se quedó con su comida' : cause === 'won-dispute' ? ': pelearon por comida' : ''}`,
  'falling-out': ([a, b]) => `${el(a)} ya no considera ${b?.male ? 'amigo' : 'amiga'} a ${el(b)}`,
  reconciliation: ([a, b]) => `${el(a)} perdona a ${el(b)}`,
};

const no = (person: Participant | undefined) => person?.name ?? 'someone';

const en: Phrases = {
  arrival: () => 'A group of strangers arrives',
  strangers: (people) => {
    const names = people.map(no);
    if (names.length === 1) return `A stranger arrives: ${names[0]}`;
    return `${names.length === 2 ? 'Two' : names.length === 3 ? 'Three' : names.length} strangers arrive: ${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
  },
  'first-fire': ([a]) => `${no(a)} lights the first bonfire`,
  hut: ([a, b]) => `${no(a)}${b ? ` and ${no(b)} finish their` : ` finishes ${a?.male ? 'his' : 'her'}`} hut`,
  hunt: ([a, ...guests]) =>
    `${no(a)} hunts a deer${guests.length === 0 ? '' : guests.length === 1 ? ` and shares it with ${no(guests[0])}` : ` and ${guests.length + 1} people eat`}`,
  nickname: ([a, b]) => `${no(b)} gives ${a?.number} a nickname: “${a?.nickname}”, ${a?.reason}`,
  birth: ([a, b, c]) => `${no(a)} is born, ${a?.male ? 'son' : 'daughter'} of ${no(b)} and ${no(c)}`,
  death: ([a], cause) => `${no(a)} dies${cause === 'old-age' ? ' of old age' : cause === 'starving' ? ' of hunger' : ''}`,
  couple: ([a, b]) => `${no(a)} and ${no(b)} are now a couple`,
  separation: ([a, b]) => `${no(a)} leaves ${no(b)}`,
  'shared-food': ([a, b]) => `${no(a)} feeds ${no(b)}, who was starving`,
  starving: ([a]) => `${no(a)} is dangerously hungry`,
  friendship: ([a, b]) => `${no(a)} considers ${no(b)} a friend`,
  enmity: ([a, b], cause) =>
    `${no(a)} can’t stand ${no(b)}${cause === 'dispute' ? `, who took ${a?.male ? 'his' : 'her'} food` : cause === 'won-dispute' ? ' after a fight over food' : ''}`,
  'falling-out': ([a, b]) => `${no(a)} no longer considers ${no(b)} a friend`,
  reconciliation: ([a, b]) => `${no(a)} forgives ${no(b)}`,
};

export const PHRASES: Record<Language, Phrases> = { es, en };

/**
 * Cuenta un suceso en una frase con los nombres marcados. Se usan los que tienen en el paso `now`, que es cuando se lee.
 * Devuelve null si no sabe contarlo.
 */
export function describe({ type, cause, people, step }: NewsItem, language: Language, now: number): string | null {
  const phrase = PHRASES[language][type];
  if (!phrase) return null;
  const participants = people.map((person) => ({
    male: person.sex === 'male',
    name: nameOf(person, now, language),
    number: numberOf(person, language),
    nickname: nicknameOf(person, step, language) ?? '',
    reason: MERIT_REASONS[language][person.nickname?.merit ?? ''] ?? '',
  }));
  const text = phrase(participants, cause);
  return upperFirst(language === 'es' ? contract(text) : text);
}
