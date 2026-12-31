// Cómo se nombra a cada habitante: con su mote si ya lo tiene o, si no, con su número.
// En las frases, un nombre va marcado como {17|el 17} para poder enlazarlo a su ficha. `plain` quita las marcas.
import type { PersonRef } from './person.ts';
import type { Language } from './texts.ts';

type Names = readonly [male: string, female: string] | string;

/** Los motes de cada motivo. La simulación solo dice cuál toca. */
export const NICKNAMES: Record<Language, Record<string, readonly Names[]>> = {
  es: {
    fire: [['el del Fuego', 'la del Fuego']],
    roof: [['el del Techo', 'la del Techo']],
    firstborn: ['Primavera'],
    bones: ['Huesos', 'Pellejo', 'Raspa'],
    kids: ['Nido Lleno', 'Tropel', 'Rebaño'],
    breakups: ['Vaivén', 'Portazo', 'Hasta Luego'],
    gifts: ['Manos Llenas', 'Migas', 'Merienda'],
    forgiving: ['Sin Rencor', 'Borrón', 'Pelillos'],
    old: ['Raíces', 'Musgo', 'Siglos'],
    fights: ['Codazos', 'Arbusto Mío', 'Nudillos'],
    losses: ['Ayunas', 'Sin Postre', 'Vuelva Luego'],
    loved: ['Buena Gente', 'Abrazos', 'Solete'],
    hated: ['Malas Pulgas', 'Nublado', 'Ortiga'],
  },
  en: {
    fire: ['First Spark'],
    roof: ['First Roof'],
    firstborn: ['First Bloom'],
    bones: ['Bones', 'Beanpole', 'Fishbone'],
    kids: ['Full Nest', 'Stampede', 'The Flock'],
    breakups: ['On and Off', 'Slammed Door', 'So Long'],
    gifts: ['Full Hands', 'Crumbs', 'Picnic'],
    forgiving: ['No Grudges', 'Clean Slate', 'Bygones'],
    old: ['Old Roots', 'Moss', 'Centuries'],
    fights: ['Elbows', 'My Bush', 'Knuckles'],
    losses: ['Empty Plate', 'No Dessert', 'Come Back Later'],
    loved: ['Good Egg', 'Hugs', 'Sunshine'],
    hated: ['Grumps', 'Rain Cloud', 'Nettle'],
  },
};

/** Por qué se gana cada mote. */
export const MERIT_REASONS: Record<Language, Record<string, string>> = {
  es: {
    fire: 'por encender la primera hoguera',
    roof: 'por terminar la primera choza',
    firstborn: 'por nacer antes que nadie',
    bones: 'por el hambre que ha pasado',
    kids: 'por tener tantos hijos',
    breakups: 'por sus rupturas',
    gifts: 'por dar de comer a los demás',
    forgiving: 'por hacer las paces tantas veces',
    old: 'por los años que tiene',
    fights: 'por echar a los demás de los arbustos',
    losses: 'porque siempre le quitan la comida',
    loved: 'por la de gente que le quiere',
    hated: 'por la de gente que no le soporta',
  },
  en: {
    fire: 'for lighting the first bonfire',
    roof: 'for finishing the first hut',
    firstborn: 'for being born before anyone else',
    bones: 'for all that hunger',
    kids: 'for having so many children',
    breakups: 'for all those breakups',
    gifts: 'for feeding other people',
    forgiving: 'for making peace so often',
    old: 'for all those years',
    fights: 'for pushing others off the bushes',
    losses: 'for always losing the food',
    loved: 'for being so well liked',
    hated: 'for getting on so many nerves',
  },
};

/** Su mote en un paso del mundo. Null si no tiene o todavía no se lo habían puesto. */
export function nicknameOf({ sex, nickname }: PersonRef, step: number, language: Language): string | null {
  if (!nickname || nickname.since > step) return null;
  const names = NICKNAMES[language][nickname.merit]?.[nickname.variant];
  if (names === undefined) return null;
  return typeof names === 'string' ? names : names[sex === 'male' ? 0 : 1];
}

const mark = (id: number, name: string) => `{${id}|${name}}`;

/** Siempre con su número: "el 17", "no. 17". */
export function numberOf({ id, sex }: PersonRef, language: Language): string {
  return mark(id, language === 'es' ? `${sex === 'male' ? 'el' : 'la'} ${id}` : `no. ${id}`);
}

export function nameOf(person: PersonRef, step: number, language: Language): string {
  const nickname = nicknameOf(person, step, language);
  return nickname === null ? numberOf(person, language) : mark(person.id, nickname);
}

/** Primera letra en mayúscula, también si empieza por un nombre marcado. */
export const upperFirst = (text: string): string =>
  text.replace(/^(\{\d+\|)?(.)/, (_, start: string | undefined, letter: string) => (start ?? '') + letter.toUpperCase());

/** "de el" y "a el" se contraen: "de {5|el 5}" pasa a "del {5|5}". */
export const contract = (text: string): string => text.replace(/\b(de|a) (\{\d+\|)el /gi, '$1l $2');

const MARKS = /\{(\d+)\|([^}]*)\}/g;

export const plain = (text: string): string => text.replace(MARKS, '$2');

/** Trozos de una frase. Los que son un nombre llevan el número del habitante. */
export function splitNames(text: string): Array<{ text: string; id: number | null }> {
  const parts: Array<{ text: string; id: number | null }> = [];
  let end = 0;
  for (const match of text.matchAll(MARKS)) {
    if (match.index > end) parts.push({ text: text.slice(end, match.index), id: null });
    parts.push({ text: match[2] ?? '', id: Number(match[1]) });
    end = match.index + match[0].length;
  }
  if (end < text.length) parts.push({ text: text.slice(end), id: null });
  return parts;
}
