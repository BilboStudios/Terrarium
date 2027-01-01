import { STEPS_PER_YEAR } from './clock.ts';
import type { Config } from './config.ts';
import type { Decision } from './decision.ts';
import { isWalkable, neighbours, type WorldMap } from './map.ts';
import type { Nickname } from './nicknames.ts';
import { randomChance, randomInt, randomPick, type RandomState } from './random.ts';
import type { Relation } from './relations.ts';

export const TRAITS = ['sociability', 'generosity', 'courage', 'temper'] as const;
export type Trait = (typeof TRAITS)[number];
/** Cada rasgo va de 0 a 100. */
export type Traits = Record<Trait, number>;

/** Posición de cada color en la paleta de la vista. */
export interface Look {
  skin: number;
  hair: number;
  clothes: number;
}

export interface Person {
  id: number;
  sex: 'female' | 'male';
  /** Paso en el que nació. Es negativo si nació antes de que empezara el mundo. */
  bornAt: number;
  /** Null si llegó de fuera y no se sabe. */
  mother: number | null;
  father: number | null;
  partner: number | null;
  /** El padre puede morir antes del parto, así que se guarda su carácter. */
  pregnancy: { since: number; father: number; fatherTraits: Traits; event: number } | null;
  /** Quien lleva en brazos a un bebé. */
  carer: number | null;
  /** Null si aún no se ha ganado ninguno. */
  nickname: Nickname | null;
  traits: Traits;
  /** Null si no lo ha elegido nadie: entonces sale de su número. */
  look: Look | null;
  /** Casilla en la que está. */
  cell: number;
  /** Casillas que le quedan hasta su destino, que es la última. Vacío si no va a ninguna parte. */
  path: number[];
  /** De 0 a 100. */
  hunger: number;
  tiredness: number;
  /** Ramas que lleva encima. */
  wood: number;
  /** Desde cuándo tiene el hambre al máximo, y el suceso que lo registró si ya corre peligro. */
  starving: { since: number; event: number | null } | null;
  /** Nombre de la acción que está haciendo. */
  activity: string | null;
  /** Su última decisión, para poder explicarla. */
  decision: Decision | null;
  /** Persona a la que va dirigida la acción, si la hay. */
  target: number | null;
  /** Animal al que persigue. */
  prey: number | null;
  /** Gente a la que conoce, por el orden en que la conoció. */
  relations: Relation[];
}

/** Un habitante tal como estaba al morir. */
export interface DeadPerson extends Person {
  diedAt: number;
}

export function ageInYears(person: Person, step: number): number {
  return Math.floor((step - person.bornAt) / STEPS_PER_YEAR);
}

/** Crea el grupo inicial, reunido alrededor de un punto al azar. */
export function createSettlers(random: RandomState, config: Config, map: WorldMap): Person[] {
  const { count, minAge, maxAge, campCells } = config.settlers;
  const walkable = [...map.terrain].flatMap((_, cell) => (isWalkable(map, cell) ? [cell] : []));
  const camp = new Set([randomPick(random, walkable)]);
  // Un Set admite añadir elementos mientras se recorre: así el campamento crece desde el centro.
  for (const cell of camp) {
    for (const next of neighbours(map.width, map.height, cell)) {
      if (camp.size < campCells && isWalkable(map, next)) camp.add(next);
    }
  }
  const cells = [...camp];
  return Array.from({ length: count }, (_, i) =>
    createAdult(random, { id: i + 1, step: 0, minAge, maxAge }, () => randomPick(random, cells)),
  );
}

/** Alguien que llega de fuera: cansado, con algo de hambre y sin conocer a nadie. */
export function createAdult(
  random: RandomState,
  { id, step, minAge, maxAge }: { id: number; step: number; minAge: number; maxAge: number },
  pickCell: () => number,
): Person {
  return {
    id,
    sex: randomChance(random, 0.5) ? 'female' : 'male',
    bornAt: step - randomInt(random, minAge * STEPS_PER_YEAR, (maxAge + 1) * STEPS_PER_YEAR - 1),
    mother: null,
    father: null,
    partner: null,
    pregnancy: null,
    carer: null,
    nickname: null,
    traits: {
      sociability: randomInt(random, 0, 100),
      generosity: randomInt(random, 0, 100),
      courage: randomInt(random, 0, 100),
      temper: randomInt(random, 0, 100),
    },
    look: null,
    cell: pickCell(),
    path: [],
    hunger: randomInt(random, 0, 40),
    tiredness: randomInt(random, 50, 90),
    wood: 0,
    starving: null,
    activity: null,
    decision: null,
    target: null,
    prey: null,
    relations: [],
  };
}
