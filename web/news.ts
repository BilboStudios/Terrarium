import type { NewsItem } from './recording.ts';
import type { Language } from './texts.ts';

type Participant = NewsItem['people'][number] | undefined;
type Phrases = Record<string, (people: NewsItem['people'], cause: string | null) => string>;

const isMale = (person: Participant) => person?.sex === 'male';
const el = (person: Participant) => (person ? `${isMale(person) ? 'el' : 'la'} ${person.id}` : 'alguien');
// "de el" y "a el" se contraen.
const del = (person: Participant) => `de ${el(person)}`.replace('de el ', 'del ');
const al = (person: Participant) => `a ${el(person)}`.replace('a el ', 'al ');

const es: Phrases = {
  arrival: () => 'Llega un grupo de desconocidos',
  'first-fire': ([a]) => `${el(a)} enciende la primera hoguera`,
  hut: ([a, b]) => `${el(a)}${b ? ` y ${el(b)} estrenan` : ' estrena'} choza`,
  birth: ([a, b, c]) => `Nace ${el(a)}, ${isMale(a) ? 'hijo' : 'hija'} ${del(b)} y ${del(c)}`,
  death: ([a], cause) => `Muere ${el(a)}${cause === 'old-age' ? ', de vejez' : cause === 'starving' ? ', de hambre' : ''}`,
  couple: ([a, b]) => `${el(a)} y ${el(b)} ya son pareja`,
  separation: ([a, b]) => `${el(a)} deja ${al(b)}`,
  'shared-food': ([a, b]) => `${el(a)} da de comer ${al(b)}, que pasaba hambre`,
  starving: ([a]) => `${el(a)} pasa tanta hambre que corre peligro`,
  friendship: ([a, b]) => `${el(a)} considera ${isMale(b) ? 'amigo' : 'amiga'} ${al(b)}`,
  enmity: ([a, b], cause) => `${el(a)} no soporta ${al(b)}${cause === 'dispute' ? ': se quedó con su comida' : cause === 'won-dispute' ? ': pelearon por comida' : ''}`,
  'falling-out': ([a, b]) => `${el(a)} ya no considera ${isMale(b) ? 'amigo' : 'amiga'} ${al(b)}`,
  reconciliation: ([a, b]) => `${el(a)} perdona ${al(b)}`,
};

const no = (person: Participant) => (person ? `no. ${person.id}` : 'someone');

const en: Phrases = {
  arrival: () => 'A group of strangers arrives',
  'first-fire': ([a]) => `${no(a)} lights the first bonfire`,
  hut: ([a, b]) => `${no(a)}${b ? ` and ${no(b)} finish their` : ` finishes ${isMale(a) ? 'his' : 'her'}`} hut`,
  birth: ([a, b, c]) => `${no(a)} is born, ${isMale(a) ? 'son' : 'daughter'} of ${no(b)} and ${no(c)}`,
  death: ([a], cause) => `${no(a)} dies${cause === 'old-age' ? ' of old age' : cause === 'starving' ? ' of hunger' : ''}`,
  couple: ([a, b]) => `${no(a)} and ${no(b)} are now a couple`,
  separation: ([a, b]) => `${no(a)} leaves ${no(b)}`,
  'shared-food': ([a, b]) => `${no(a)} feeds ${no(b)}, who was starving`,
  starving: ([a]) => `${no(a)} is dangerously hungry`,
  friendship: ([a, b]) => `${no(a)} considers ${no(b)} a friend`,
  enmity: ([a, b], cause) =>
    `${no(a)} can’t stand ${no(b)}${cause === 'dispute' ? `, who took ${isMale(a) ? 'his' : 'her'} food` : cause === 'won-dispute' ? ' after a fight over food' : ''}`,
  'falling-out': ([a, b]) => `${no(a)} no longer considers ${no(b)} a friend`,
  reconciliation: ([a, b]) => `${no(a)} forgives ${no(b)}`,
};

export const PHRASES: Record<Language, Phrases> = { es, en };

/** Cuenta un suceso en una frase. Devuelve null si no sabe contarlo. */
export function describe({ type, cause, people }: NewsItem, language: Language): string | null {
  const text = PHRASES[language][type]?.(people, cause);
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : null;
}
