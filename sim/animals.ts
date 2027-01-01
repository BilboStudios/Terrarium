import { STEPS_PER_DAY } from './clock.ts';
import type { Config } from './config.ts';
import { distanceBetweenCells, isWalkable, type WorldMap } from './map.ts';
import { createRandom, randomInt, randomPick, type RandomState } from './random.ts';

export const SPECIES = ['rabbit', 'deer'] as const;
export type Species = (typeof SPECIES)[number];

export interface Animal {
  id: number;
  species: Species;
  /** Paso en el que nació. Los que ya estaban al empezar son adultos. */
  bornAt: number;
  cell: number;
  /** Casilla hacia la que pasea, o null si está pastando. */
  goal: number | null;
}

export interface SpeciesConfig {
  /** Grupos que hay al empezar y animales en cada uno. */
  groups: number;
  perGroup: number;
  /** Cuando hay tantos dejan de tener crías. */
  capacity: number;
  /** Probabilidad diaria de que un adulto con compañía tenga una cría, si no hubiera casi ninguno. */
  birthsPerDay: number;
  /** Días que tarda en crecer. A las crías no se las caza. */
  growingDays: number;
  /** Si quedan estos o menos, no se los caza. */
  spared: number;
  /** Casillas a las que huye de la gente y probabilidad de dar cada paso de la huida. */
  fear: number;
  alertness: number;
  /** Probabilidad en cada paso de dejar de pastar y moverse un poco. */
  roamChance: number;
}

/** Para que su azar no sea el mismo que el del mapa ni el de los árboles. */
const SEED_OFFSET = 15485863;
const GROUP_RADIUS = 3;

/** Reparte los primeros animales. Usa su propio azar, así que sirve también para mundos ya empezados. */
export function placeAnimals(
  seed: number,
  map: WorldMap,
  config: Record<Species, Pick<SpeciesConfig, 'groups' | 'perGroup' | 'growingDays'>>,
  step: number,
): Animal[] {
  const random = createRandom(seed + SEED_OFFSET);
  const grass = [...map.terrain].flatMap((_, cell) => (isWalkable(map, cell) ? [cell] : []));
  const animals: Animal[] = [];
  for (const species of SPECIES) {
    const { groups, perGroup, growingDays } = config[species];
    for (let i = 0; i < groups && grass.length > 0; i++) {
      const centre = randomPick(random, grass);
      for (let j = 0; j < perGroup; j++) {
        const cell = cellNear(random, map, centre, GROUP_RADIUS) ?? centre;
        animals.push({ id: animals.length + 1, species, bornAt: step - growingDays * STEPS_PER_DAY, cell, goal: null });
      }
    }
  }
  return animals;
}

/** Una casilla de hierba al azar alrededor de otra, o null si ha caído en el agua o fuera. */
export function cellNear(random: RandomState, map: WorldMap, centre: number, radius: number): number | null {
  const x = (centre % map.width) + randomInt(random, -radius, radius);
  const y = Math.floor(centre / map.width) + randomInt(random, -radius, radius);
  const cell = y * map.width + x;
  return x >= 0 && x < map.width && y >= 0 && y < map.height && isWalkable(map, cell) ? cell : null;
}

/** La casilla de al lado que queda más cerca de otra, o más lejos. Null si ninguna mejora la actual. */
export function stepTowards(map: WorldMap, from: number, other: number, away: boolean): number | null {
  const { width, height } = map;
  const x = from % width;
  const y = Math.floor(from / width);
  const otherX = other % width;
  const otherY = Math.floor(other / width);
  const sign = away ? -1 : 1;
  const cost = (cx: number, cy: number) => sign * Math.hypot(cx - otherX, cy - otherY);
  let best: { cell: number; cost: number } | null = null;
  const current = cost(x, y);
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx;
      const ny = y + dy;
      if ((dx === 0 && dy === 0) || nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
      // En diagonal no se puede rozar una esquina de agua.
      if (![ny * width + nx, y * width + nx, ny * width + x].every((cell) => isWalkable(map, cell))) continue;
      const next = cost(nx, ny);
      if (next < current && (!best || next < best.cost)) best = { cell: ny * width + nx, cost: next };
    }
  }
  return best?.cell ?? null;
}

export function isGrown(animal: Animal, step: number, config: Config): boolean {
  return step - animal.bornAt >= config.animals[animal.species].growingDays * STEPS_PER_DAY;
}

/** Si quedan bastantes de una especie para poder cazarla. */
export function isPlentiful({ animals }: { animals: Animal[] }, species: Species, config: Config): boolean {
  return animals.filter((animal) => animal.species === species).length > config.animals[species].spared;
}

/** El animal que se puede cazar más cercano a una casilla. */
export function nearestPrey(
  world: { map: WorldMap; animals: Animal[]; step: number },
  cell: number,
  config: Config,
): { animal: Animal; distance: number } | null {
  const huntable = new Set(SPECIES.filter((species) => isPlentiful(world, species, config)));
  let nearest: { animal: Animal; distance: number } | null = null;
  for (const animal of world.animals) {
    if (!huntable.has(animal.species) || !isGrown(animal, world.step, config)) continue;
    const distance = distanceBetweenCells(world.map, cell, animal.cell);
    if (!nearest || distance < nearest.distance) nearest = { animal, distance };
  }
  return nearest;
}
