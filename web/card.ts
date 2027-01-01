// Lo que cuenta la ficha de un habitante, sin tocar la página: textos en cada idioma.
import { contract, nameOf, nicknameOf, numberOf, plain, upperFirst } from './names.ts';
import type { Life, PersonFile, PersonRef } from './person.ts';
import type { Doing } from './recording.ts';
import type { Language } from './texts.ts';

type Sex = PersonFile['sex'];
type Trait = keyof PersonFile['traits'];

interface CardTexts {
  age(years: number): string;
  died(years: number, cause: string | null, sex: Sex): string;
  /** Rasgo muy alto o muy bajo. */
  trait(trait: Trait, high: boolean, sex: Sex): string;
  balanced: string;
  /** Qué hace. `other` ya es el nombre de la otra persona. */
  doing(activity: string | null, other: string | null): string;
  /** Por qué lo hace, o null si no hay nada que explicar. */
  why(activity: string | null, reasons: Record<string, number>, sex: Sex): string | null;
}

const HIGH = 65;
const LOW = 35;
const hungry = (hunger = 0) => (hunger >= 90 ? 2 : hunger >= 50 ? 1 : 0);

const es: CardTexts = {
  age: (years) => (years < 1 ? 'Menos de un año' : years === 1 ? '1 año' : `${years} años`),
  died: (years, cause, sex) =>
    `${sex === 'male' ? 'Muerto' : 'Muerta'} a los ${years} ${years === 1 ? 'año' : 'años'}${cause === 'old-age' ? ', de vejez' : cause === 'starving' ? ', de hambre' : ''}`,
  trait: (trait, high, sex) => {
    const o = sex === 'male' ? 'o' : 'a';
    return {
      sociability: high ? 'sociable' : `solitari${o}`,
      generosity: high ? `generos${o}` : 'egoísta',
      courage: high ? 'valiente' : `miedos${o}`,
      temper: high ? 'con mal genio' : `tranquil${o}`,
    }[trait];
  },
  balanced: 'de carácter equilibrado',
  doing: (activity, other) => {
    const withOther = other ?? 'alguien';
    const phrases: Record<string, string> = {
      eat: 'Come bayas.',
      'gather-wood': 'Va a por leña.',
      'build-hut': 'Construye su choza.',
      'go-home': 'Vuelve a casa.',
      'light-fire': 'Enciende una hoguera.',
      'warm-up': 'Pasa el rato en la hoguera.',
      arrive: 'Llega de fuera.',
      hunt: 'Va de caza.',
      rest: 'Descansa.',
      'search-food': 'Va a buscar comida.',
      'seek-company': `Busca la compañía de ${withOther}.`,
      'share-food': `Lleva comida a ${withOther}.`,
      sleep: 'Duerme.',
      stroll: 'Da un paseo.',
      carried: `Va en brazos de ${withOther}.`,
    };
    return phrases[activity ?? ''] ?? 'Está sin hacer nada.';
  },
  why: (activity, reasons, sex) => {
    const o = sex === 'male' ? 'o' : 'a';
    const { hunger, tiredness = 0, night, affinity = 0, sociability = 0, generosity = 0, courage = 0 } = reasons;
    switch (activity) {
      case 'eat':
      case 'hunt':
      case 'search-food':
        return ['Tiene algo de hambre.', 'Tiene hambre.', 'Tiene muchísima hambre.'][hungry(hunger)] ?? null;
      case 'sleep':
        return tiredness >= 80 ? `Está agotad${o}.` : night ? 'Es de noche.' : `Está cansad${o}.`;
      case 'seek-company':
        return affinity >= 20 ? 'Se llevan bien.' : sociability >= HIGH ? 'Le gusta estar con gente.' : 'Le apetece estar con alguien.';
      case 'share-food':
        return affinity >= 20 ? 'Le importa y pasa hambre.' : generosity >= HIGH ? `Es generos${o} y le ve pasar hambre.` : 'Le ve pasar hambre.';
      case 'stroll':
        return courage >= HIGH ? 'Le gusta explorar.' : 'No necesita nada más ahora.';
      case 'arrive':
        return 'Aquí no conoce a nadie todavía.';
      case 'gather-wood':
        return 'La leña sirve para el fuego y para construir.';
      case 'build-hut':
        return 'Quiere un techo para su familia.';
      case 'go-home':
        return 'Es de noche y prefiere dormir a cubierto.';
      case 'light-fire':
        return 'Se hace de noche y hay gente cerca.';
      case 'warm-up':
        return sociability >= HIGH ? 'Le gusta estar con gente.' : 'Es la hora del fuego.';
      case 'rest':
        return 'No necesita nada más ahora.';
      default:
        return null;
    }
  },
};

const en: CardTexts = {
  age: (years) => (years < 1 ? 'Under a year old' : years === 1 ? '1 year old' : `${years} years old`),
  died: (years, cause) =>
    `Died aged ${years}${cause === 'old-age' ? ', of old age' : cause === 'starving' ? ', of hunger' : ''}`,
  trait: (trait, high) =>
    ({
      sociability: high ? 'sociable' : 'solitary',
      generosity: high ? 'generous' : 'selfish',
      courage: high ? 'brave' : 'timid',
      temper: high ? 'bad-tempered' : 'calm',
    })[trait],
  balanced: 'even-natured',
  doing: (activity, other) => {
    const withOther = other ?? 'someone';
    const phrases: Record<string, string> = {
      eat: 'Eating berries.',
      'gather-wood': 'Collecting wood.',
      'build-hut': 'Building a hut.',
      'go-home': 'Going home.',
      'light-fire': 'Lighting a bonfire.',
      'warm-up': 'By the bonfire.',
      arrive: 'Arriving from afar.',
      hunt: 'Out hunting.',
      rest: 'Resting.',
      'search-food': 'Going to look for food.',
      'seek-company': `Looking for ${withOther}’s company.`,
      'share-food': `Taking food to ${withOther}.`,
      sleep: 'Sleeping.',
      stroll: 'Out for a walk.',
      carried: `Being carried by ${withOther}.`,
    };
    return phrases[activity ?? ''] ?? 'Doing nothing.';
  },
  why: (activity, reasons) => {
    const { hunger, tiredness = 0, night, affinity = 0, sociability = 0, generosity = 0, courage = 0 } = reasons;
    switch (activity) {
      case 'eat':
      case 'hunt':
      case 'search-food':
        return ['A bit hungry.', 'Hungry.', 'Extremely hungry.'][hungry(hunger)] ?? null;
      case 'sleep':
        return tiredness >= 80 ? 'Exhausted.' : night ? 'It’s night.' : 'Tired.';
      case 'seek-company':
        return affinity >= 20 ? 'They get along.' : sociability >= HIGH ? 'Likes being around people.' : 'Feels like being with someone.';
      case 'share-food':
        return affinity >= 20 ? 'Cares about them, and they’re hungry.' : generosity >= HIGH ? 'Generous, and sees them going hungry.' : 'Sees them going hungry.';
      case 'stroll':
        return courage >= HIGH ? 'Likes exploring.' : 'Needs nothing else right now.';
      case 'arrive':
        return 'Doesn’t know anybody here yet.';
      case 'gather-wood':
        return 'Wood is good for fires and for building.';
      case 'build-hut':
        return 'Wants a roof for the family.';
      case 'go-home':
        return 'It’s night, and a roof beats the grass.';
      case 'light-fire':
        return 'It’s getting dark and there are people around.';
      case 'warm-up':
        return sociability >= HIGH ? 'Likes being around people.' : 'It’s bonfire time.';
      case 'rest':
        return 'Needs nothing else right now.';
      default:
        return null;
    }
  },
};

export const CARD_TEXTS: Record<Language, CardTexts> = { es, en };

export interface CardLines {
  name: string;
  /** Su número, si el nombre es un mote. */
  number: string | null;
  age: string;
  character: string;
  doing: string | null;
  why: string | null;
}

/** Los textos de cabecera de una ficha en un paso del mundo. */
export function cardLines(
  person: PersonFile,
  life: Life,
  doing: Doing | null,
  other: PersonRef | null,
  step: number,
  stepsPerYear: number,
  language: Language,
): CardLines {
  const texts = CARD_TEXTS[language];
  const years = Math.floor(((life.death?.step ?? step) - person.bornAt) / stepsPerYear);
  const marked = (Object.keys(person.traits) as Trait[]).flatMap((trait) => {
    const value = person.traits[trait];
    return value >= HIGH || value <= LOW ? [texts.trait(trait, value >= HIGH, person.sex)] : [];
  });
  const character = marked.length ? marked.join(', ') : texts.balanced;
  const otherName = other && nameOf(other, step, language);
  const doingText = shownText(texts.doing(doing?.activity ?? null, otherName), language);
  const shown = life.death ? null : doing;
  return {
    name: upperFirst(plain(nameOf(person, step, language))),
    number: nicknameOf(person, step, language) === null ? null : upperFirst(plain(numberOf(person, language))),
    age: life.death ? texts.died(years, life.death.cause, person.sex) : texts.age(years),
    character: character.charAt(0).toUpperCase() + character.slice(1),
    doing: shown && doingText,
    why: shown && texts.why(shown.activity, shown.reasons, person.sex),
  };
}

/** Nombres seguidos, con mayúscula solo en el primero. */
export const listNames = (names: readonly string[]) => upperFirst(names.join(', '));

const shownText = (text: string, language: Language) => upperFirst(language === 'es' ? contract(text) : text);
