// Las frases del periódico. Puede exagerar el tono, pero solo contar lo que trae la noticia: nunca inventar hechos.
import { contract, MERIT_REASONS, nameOf, nicknameOf, numberOf, upperFirst } from './names.ts';
import type { Story } from './paper.ts';
import type { PersonRef } from './person.ts';
import type { Language } from './texts.ts';

export interface Article {
  headline: string;
  body: string;
}

type Template = (a: string, b: string, c: string, story: Story) => Article;

const male = (person: PersonRef | undefined) => person?.sex === 'male';
const upper = upperFirst;
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Elige según la causa de una enemistad: pelea que perdió, pelea que ganó o ninguna. */
const byFight = (cause: string | null, lost: string, won: string, none: string) =>
  cause === 'dispute' ? lost : cause === 'won-dispute' ? won : none;

// Datos que quizá no están: la frase entera se omite si falta.
const after = (days: number | undefined, text: (days: number) => string) => (days === undefined ? '' : text(days));

const esChildren = (n = 0) => (n === 0 ? 'No deja hijos.' : `Deja ${plural(n, 'hijo', 'hijos')}.`);
const esDays = (n: number) => (n === 0 ? 'menos de un día' : plural(n, 'día', 'días'));
const esCause = (cause: string | null) => (cause === 'old-age' ? 'de vejez' : cause === 'starving' ? 'de hambre' : 'por causas sin aclarar');
const esOrder = (order: number | undefined, what: string) => (order === 1 ? ` Es ${what} en el Terrario.` : '');

/** "a, b y c", sin los que falten. */
function list(names: string[], and: string): string {
  const present = names.filter(Boolean);
  return present.length < 2 ? (present[0] ?? '') : `${present.slice(0, -1).join(', ')} ${and} ${present.at(-1)}`;
}

/** Quien estrena mote: su número de siempre, el mote y el motivo. */
function namesake({ people: [person], step }: Story, language: Language) {
  if (!person) return { number: '', nickname: '', reason: '' };
  return {
    number: numberOf(person, language),
    nickname: nicknameOf(person, step, language) ?? '',
    reason: MERIT_REASONS[language][person.nickname?.merit ?? ''] ?? '',
  };
}

const es: Record<string, Template[]> = {
  strangers: [
    (a, b, c, { people }) => ({
      headline: people.length > 1 ? `Caras nuevas en el Terrario` : `Una cara nueva en el Terrario`,
      body: `${upper(list([a, b, c], 'y'))} ${people.length > 1 ? 'han llegado andando' : 'ha llegado andando'} desde fuera del mapa. Qué hay allí, no consta.`,
    }),
    (a, b, c, { people }) => ({
      headline: people.length > 1 ? `Llegan de fuera y no conocen a nadie` : `Llega de fuera y no conoce a nadie`,
      body: `Hay sitio para ${list([a, b, c], 'y')}. Bayas, ya veremos.`,
    }),
  ],
  nickname: [
    (_a, b, _c, story) => ({
      headline: `Ya nadie dirá «${namesake(story, 'es').number}»`,
      body: `${upper(b)} ha empezado a llamarle ${namesake(story, 'es').nickname}, ${namesake(story, 'es').reason}. Y se le ha quedado.`,
    }),
    (_a, b, _c, story) => ({
      headline: `Mote nuevo: ${namesake(story, 'es').nickname}`,
      body: `Se lo ha ganado ${namesake(story, 'es').number} ${namesake(story, 'es').reason}. La idea ha sido de ${b}.`,
    }),
  ],
  hut: [
    (a, b, _c, { facts, people }) => ({
      headline: `Se acabó dormir al raso`,
      body: `${upper(a)}${people[1] ? ` y ${b} han` : ' ha'} terminado una choza. ${facts['order'] === 1 ? 'Es la primera del Terrario.' : `Es la número ${facts['order']} de esta sociedad.`}`,
    }),
    (a, b, _c, { facts, people }) => ({
      headline: `Choza nueva para ${a}${people[1] ? ` y ${b}` : ''}`,
      body: `Está hecha rama a rama. ${facts['order'] === 1 ? 'Es la primera del Terrario.' : `Ya se han construido ${facts['order']}.`}`,
    }),
  ],
  hunt: [
    (a, _b, _c, { facts }) => ({
      headline: `Hoy no hay bayas: ${a} trae un ciervo`,
      body: `${facts['order'] === 1 ? 'Es el primero que se caza en el Terrario. ' : ''}${facts['eaters'] === 1 ? 'No había nadie cerca con hambre, así que no hubo que repartir.' : `Han comido ${facts['eaters']} personas.`}`,
    }),
    (a, _b, _c, { facts }) => ({
      headline: `${upper(a)} vuelve de caza con un ciervo`,
      body: `${facts['eaters'] === 1 ? 'Se lo ha comido sin compañía.' : `Ha dado para ${facts['eaters']}.`} Ya van ${facts['order']} en esta sociedad. Los ciervos no han hecho declaraciones.`,
    }),
  ],
  'first-fire': [
    (a) => ({
      headline: `Se hizo la luz: primera hoguera`,
      body: `${upper(a)} enciende la primera hoguera del Terrario. Las noches ya no serán tan oscuras.`,
    }),
  ],
  arrival: [
    (_a, _b, _c, { facts }) => ({
      headline: `${facts['count']} desconocidos y ningún plan`,
      body: `Un grupo de ${facts['count']} personas se instala junto a los arbustos. No traen casas, ni dinero, ni nombres. Traen hambre.`,
    }),
  ],
  birth: [
    (a, b, c, { facts, people }) => ({
      headline: `Uno más a la hora de comer: nace ${a}`,
      body: `${upper(b)}, de ${facts['motherAge']} años, y ${c}, de ${facts['fatherAge']}, son los padres.${facts['sibling'] === 1 ? ' Para ella es la primera vez.' : ` Ella ya suma ${facts['sibling']} partos.`}${esOrder(facts['order'], male(people[0]) ? 'el primer nacido' : 'la primera nacida')}`,
    }),
    (a, b, c, { facts, people }) => ({
      headline: `${upper(b)} y ${c} ya no dormirán igual`,
      body: `Ha nacido ${a}.${facts['sibling'] === 1 ? ` Es ${male(people[0]) ? 'el primer hijo' : 'la primera hija'} de ${b}.` : ` Con ${male(people[0]) ? 'él' : 'ella'}, ${b} suma ${facts['sibling']} hijos.`}${esOrder(facts['order'], 'el primer nacimiento')}`,
    }),
    (a, b, c, { facts, people }) => ({
      headline: `Llega ${a}, sin saber dónde se mete`,
      body: `${male(people[0]) ? 'Hijo' : 'Hija'} de ${b} y de ${c}. Es el nacimiento número ${facts['order']} de esta sociedad.`,
    }),
  ],
  death: [
    (a, _b, _c, { facts, cause }) => ({
      headline: `Adiós a ${a}`,
      body: `Ha muerto ${esCause(cause)} a los ${facts['age']} años. ${esChildren(facts['children'])}${esOrder(facts['order'], 'la primera muerte')}`,
    }),
    (a, _b, _c, { facts, cause }) => ({
      headline: `Muere ${a} a los ${facts['age']} años`,
      body: `Se ha ido ${esCause(cause)}. ${esChildren(facts['children'])}${esOrder(facts['order'], 'la primera muerte')} Las bayas siguen creciendo.`,
    }),
    (a, _b, _c, { facts, cause }) => ({
      headline: `El Terrario pierde a ${a}`,
      body: `Tenía ${facts['age']} años y ha muerto ${esCause(cause)}. ${esChildren(facts['children'])}`,
    }),
  ],
  couple: [
    (a, b, _c, { facts }) => ({
      headline: `${upper(a)} y ${b}, juntos`,
      body: `Ella tiene ${facts['ageA']} años y él, ${facts['ageB']}. Ya son pareja, y ya lo sabe todo el mundo.`,
    }),
    (a, b, _c, { facts }) => ({
      headline: `Hay amor entre los arbustos`,
      body: `${upper(a)} y ${b} han empezado una relación. Suman ${(facts['ageA'] ?? 0) + (facts['ageB'] ?? 0)} años entre los dos.`,
    }),
    (a, b, _c, { facts }) => ({
      headline: `Se confirma lo de ${a} y ${b}`,
      body: `La pareja, de ${facts['ageA']} y ${facts['ageB']} años, es oficial. Oficial aquí significa que sale en este periódico.`,
    }),
  ],
  separation: [
    (a, b, _c, { facts }) => ({
      headline: `${upper(a)} y ${b} lo dejan`,
      body: `La decisión ha sido de ${a}.${after(facts['days'], (n) => ` La relación ha durado ${esDays(n)}.`)}`,
    }),
    (a, b, _c, { facts }) => ({
      headline: `Se acabó: ruptura entre ${a} y ${b}`,
      body: `${after(facts['days'], (n) => `Han aguantado ${esDays(n)}. `)}Quien ha dado el paso es ${a}.`,
    }),
  ],
  'shared-food': [
    (a, b) => ({
      headline: `${upper(a)} da su comida a quien más la necesita`,
      body: `${upper(b)} estaba en peligro por el hambre. ${upper(a)} le ha dado de comer.`,
    }),
    (a, b) => ({
      headline: `Unas bayas a tiempo`,
      body: `Cuando ${b} ya corría peligro por no comer, ha aparecido ${a} con comida.`,
    }),
    (a, b) => ({
      headline: `El gesto del año es de ${a}`,
      body: `Ha compartido su comida con ${b}, que llevaba demasiado sin probar nada. Lo del año es opinión nuestra.`,
    }),
  ],
  enmity: [
    (a, b, _c, { cause }) => ({
      headline: `${upper(a)} no quiere ver a ${b} ni en pintura`,
      body: byFight(cause, `El motivo: una pelea por un arbusto en la que ${b} se quedó con la comida.`, `Pelearon por un arbusto. Ganó ${a}, pero el enfado sigue.`, `No ha habido un gran motivo. Ha sido el trato diario.`),
    }),
    (a, b, _c, { cause }) => ({
      headline: byFight(cause, `Enemistad por unas bayas`, `Ganar no le ha quitado el enfado`, `Una enemistad cocida a fuego lento`),
      body: byFight(cause, `${upper(b)} echó a ${a} de un arbusto. ${upper(a)} no lo olvida.`, `${upper(a)} echó a ${b} de un arbusto y, aun así, no le soporta.`, `${upper(a)} ya no soporta a ${b}. No consta que una pelea lo haya provocado: ha sido el roce.`),
    }),
    (a, b, _c, { cause }) => ({
      headline: `Mal ambiente entre ${a} y ${b}`,
      body: `${upper(a)} le ha cogido manía. ${byFight(cause, 'La gota que ha colmado el vaso: la comida de un arbusto.', 'La gota que ha colmado el vaso: una pelea por comida, y eso que la ganó.', 'Motivo concreto no consta.')}`,
    }),
  ],
  'falling-out': [
    (a, b, _c, { facts }) => ({
      headline: `Amistad rota`,
      body: `${upper(a)} ya no cuenta a ${b} entre sus amistades.${after(facts['days'], (n) => ` Le ha durado ${esDays(n)}.`)}`,
    }),
    (a, b, _c, { facts }) => ({
      headline: `${upper(a)} se distancia de ${b}`,
      body: `${after(facts['days'], (n) => `Hace ${esDays(n)} eran de confianza. `)}Ahora, ni fu ni fa.`,
    }),
  ],
  reconciliation: [
    (a, b, _c, { facts }) => ({
      headline: `${upper(a)} perdona a ${b}`,
      body: `${after(facts['days'], (n) => `El enfado ha durado ${esDays(n)}. `)}Amistad no es, pero ya se puede estar cerca.`,
    }),
    (a, b, _c, { facts }) => ({
      headline: `Tregua entre los arbustos`,
      body: `${upper(a)} ha dejado de llevarse mal con ${b}${after(facts['days'], (n) => `, ${esDays(n)} después`)}.`,
    }),
  ],
};

const enChildren = (n = 0) => (n === 0 ? 'Leaves no children.' : `Leaves ${plural(n, 'child', 'children')}.`);
const enDays = (n: number) => (n === 0 ? 'less than a day' : plural(n, 'day', 'days'));
const enCause = (cause: string | null) => (cause === 'old-age' ? 'of old age' : cause === 'starving' ? 'of hunger' : 'of unclear causes');
const enOrder = (order: number | undefined, what: string) => (order === 1 ? ` It is the first ${what} in the Terrarium.` : '');

const en: Record<string, Template[]> = {
  strangers: [
    (a, b, c, { people }) => ({
      headline: people.length > 1 ? `New faces in the Terrarium` : `A new face in the Terrarium`,
      body: `${upper(list([a, b, c], 'and'))} ${people.length > 1 ? 'have' : 'has'} walked in from beyond the map. What lies out there is not on record.`,
    }),
    (a, b, c, { people }) => ({
      headline: people.length > 1 ? `In from outside, and they know nobody` : `In from outside, knowing nobody`,
      body: `There is room for ${list([a, b, c], 'and')}. Berries, we shall see.`,
    }),
  ],
  nickname: [
    (_a, b, _c, story) => ({
      headline: `Nobody will say “${namesake(story, 'en').number}” again`,
      body: `${upper(b)} started using the name ${namesake(story, 'en').nickname}, ${namesake(story, 'en').reason}. It stuck.`,
    }),
    (_a, b, _c, story) => ({
      headline: `New nickname: ${namesake(story, 'en').nickname}`,
      body: `It belongs to ${namesake(story, 'en').number}, ${namesake(story, 'en').reason}. The idea came from ${b}.`,
    }),
  ],
  hut: [
    (a, b, _c, { facts, people }) => ({
      headline: `No more sleeping rough`,
      body: `${upper(a)}${people[1] ? ` and ${b} have` : ' has'} finished a hut. ${facts['order'] === 1 ? 'It is the first in the Terrarium.' : `It is number ${facts['order']} in this society.`}`,
    }),
    (a, b, _c, { facts, people }) => ({
      headline: `A new hut for ${a}${people[1] ? ` and ${b}` : ''}`,
      body: `Built branch by branch. ${facts['order'] === 1 ? 'It is the first in the Terrarium.' : `That makes ${facts['order']} so far.`}`,
    }),
  ],
  hunt: [
    (a, _b, _c, { facts }) => ({
      headline: `No berries today: ${a} brings a deer`,
      body: `${facts['order'] === 1 ? 'It is the first ever hunted in the Terrarium. ' : ''}${facts['eaters'] === 1 ? 'Nobody hungry was around, so there was no need to share.' : `It fed ${facts['eaters']} people.`}`,
    }),
    (a, _b, _c, { facts }) => ({
      headline: `${upper(a)} returns from the hunt with a deer`,
      body: `${facts['eaters'] === 1 ? 'It was eaten without company.' : `It fed ${facts['eaters']}.`} That makes ${facts['order']} in this society. The deer had no comment.`,
    }),
  ],
  'first-fire': [
    (a) => ({
      headline: `Let there be light: the first bonfire`,
      body: `${upper(a)} lights the first bonfire in the Terrarium. Nights will never be quite as dark.`,
    }),
  ],
  arrival: [
    (_a, _b, _c, { facts }) => ({
      headline: `${facts['count']} strangers, no plan`,
      body: `A group of ${facts['count']} people settles beside the bushes. They bring no houses, no money and no names. They bring an appetite.`,
    }),
  ],
  birth: [
    (a, b, c, { facts }) => ({
      headline: `One more for dinner: ${a} is born`,
      body: `The parents are ${b}, aged ${facts['motherAge']}, and ${c}, aged ${facts['fatherAge']}.${facts['sibling'] === 1 ? ' It is her first.' : ` She now has ${facts['sibling']}.`}${enOrder(facts['order'], 'birth')}`,
    }),
    (a, b, c, { facts }) => ({
      headline: `Sleepless nights for ${b} and ${c}`,
      body: `${upper(a)} has been born.${facts['sibling'] === 1 ? ` It is the first child for ${b}.` : ` That makes ${facts['sibling']} for ${b}.`}${enOrder(facts['order'], 'birth')}`,
    }),
    (a, b, c, { facts, people }) => ({
      headline: `Enter ${a}, unaware of what awaits`,
      body: `${male(people[0]) ? 'Son' : 'Daughter'} of ${b} and ${c}. This is birth number ${facts['order']} in this society.`,
    }),
  ],
  death: [
    (a, _b, _c, { facts, cause }) => ({
      headline: `Farewell, ${a}`,
      body: `Died ${enCause(cause)} at ${facts['age']}. ${enChildren(facts['children'])}${enOrder(facts['order'], 'death')}`,
    }),
    (a, _b, _c, { facts, cause }) => ({
      headline: `${upper(a)} dies aged ${facts['age']}`,
      body: `Gone ${enCause(cause)}. ${enChildren(facts['children'])}${enOrder(facts['order'], 'death')} The berries keep growing.`,
    }),
    (a, _b, _c, { facts, cause }) => ({
      headline: `The Terrarium loses ${a}`,
      body: `Aged ${facts['age']}, ${enCause(cause)}. ${enChildren(facts['children'])}`,
    }),
  ],
  couple: [
    (a, b, _c, { facts }) => ({
      headline: `${upper(a)} and ${b}, together`,
      body: `She is ${facts['ageA']} and he is ${facts['ageB']}. They are a couple, and now everybody knows.`,
    }),
    (a, b, _c, { facts }) => ({
      headline: `Love among the bushes`,
      body: `${upper(a)} and ${b} have started seeing each other. They are ${(facts['ageA'] ?? 0) + (facts['ageB'] ?? 0)} years old between them.`,
    }),
    (a, b, _c, { facts }) => ({
      headline: `It’s official: ${a} and ${b}`,
      body: `The couple, aged ${facts['ageA']} and ${facts['ageB']}, have confirmed it. Confirmed here means printed in this paper.`,
    }),
  ],
  separation: [
    (a, b, _c, { facts }) => ({
      headline: `${upper(a)} and ${b} split up`,
      body: `It was the decision of ${a}.${after(facts['days'], (n) => ` It lasted ${enDays(n)}.`)}`,
    }),
    (a, b, _c, { facts }) => ({
      headline: `It’s over between ${a} and ${b}`,
      body: `${after(facts['days'], (n) => `They managed ${enDays(n)}. `)}The one who left is ${a}.`,
    }),
  ],
  'shared-food': [
    (a, b) => ({
      headline: `${upper(a)} feeds the one who needs it most`,
      body: `${upper(b)} was in danger from hunger. ${upper(a)} brought food.`,
    }),
    (a, b) => ({
      headline: `Berries, just in time`,
      body: `With ${b} already in danger from not eating, ${a} turned up with food.`,
    }),
    (a, b) => ({
      headline: `Gesture of the year goes to ${a}`,
      body: `Shared food with ${b}, who had gone far too long without any. “Of the year” is our opinion.`,
    }),
  ],
  enmity: [
    (a, b, _c, { cause }) => ({
      headline: `${upper(a)} can’t stand the sight of ${b}`,
      body: byFight(cause, `The reason: a fight over a bush, in which ${b} kept the food.`, `They fought over a bush. The winner was ${a}, but the anger remains.`, `There was no big reason. Just daily life.`),
    }),
    (a, b, _c, { cause }) => ({
      headline: byFight(cause, `Enemies over a few berries`, `Winning was not enough`, `A slow-cooked feud`),
      body: byFight(cause, `${upper(b)} threw ${a} out of a bush. ${upper(a)} has not forgotten.`, `${upper(a)} threw ${b} out of a bush, and still can’t bear the sight.`, `${upper(a)} can’t bear ${b} any more. No fight is on record as the cause: it just built up.`),
    }),
    (a, b, _c, { cause }) => ({
      headline: `Bad blood between ${a} and ${b}`,
      body: `${upper(a)} has taken against ${b}. ${byFight(cause, 'The last straw: the food in a bush.', 'The last straw: a fight over food, despite winning it.', 'No specific reason is on record.')}`,
    }),
  ],
  'falling-out': [
    (a, b, _c, { facts }) => ({
      headline: `A friendship ends`,
      body: `${upper(a)} no longer counts ${b} as a friend.${after(facts['days'], (n) => ` It lasted ${enDays(n)}.`)}`,
    }),
    (a, b, _c, { facts }) => ({
      headline: `${upper(a)} drifts away from ${b}`,
      body: `${after(facts['days'], (n) => `Close until recently: it lasted ${enDays(n)}. `)}Now, neither here nor there.`,
    }),
  ],
  reconciliation: [
    (a, b, _c, { facts }) => ({
      headline: `${upper(a)} forgives ${b}`,
      body: `${after(facts['days'], (n) => `The grudge lasted ${enDays(n)}. `)}They are not friends, but they can be near each other.`,
    }),
    (a, b, _c, { facts }) => ({
      headline: `Truce among the bushes`,
      body: `${upper(a)} no longer sees ${b} as an enemy${after(facts['days'], (n) => `, ${enDays(n)} later`)}.`,
    }),
  ],
};

export const ARTICLES: Record<Language, Record<string, Template[]>> = { es, en };

/** Escribe una noticia con los nombres marcados. `now` es cuando se publica. Null si no hay plantilla para ese suceso. */
export function writeArticle(story: Story, language: Language, now: number): Article | null {
  const templates = ARTICLES[language][story.type];
  const template = templates?.[story.turn % templates.length];
  if (!template) return null;
  const [a = '', b = '', c = ''] = story.people.map((person) => nameOf(person, now, language));
  const { headline, body } = template(a, b, c, story);
  const tidy = (text: string) => upperFirst((language === 'es' ? contract(text) : text).trim());
  return { headline: tidy(headline), body: tidy(body) };
}
