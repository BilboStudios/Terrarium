import { type Animal, placeAnimals } from './animals.ts';
import type { Config } from './config.ts';
import { recordEvent, type WorldEvent } from './events.ts';
import type { Fire } from './fires.ts';
import type { Guest } from './guests.ts';
import type { Hut } from './huts.ts';
import { generateMap, type WorldMap } from './map.ts';
import { createSettlers, type DeadPerson, type Person } from './person.ts';
import { createRandom, type RandomState } from './random.ts';
import { RULES } from './rules/index.ts';
import { plantTrees, type Tree } from './trees.ts';

/** Versión de la forma del estado. Al cambiarla, añade la migración en `save.ts`. */
export const WORLD_VERSION = 12;

/** Todo el estado del mundo. Solo contiene datos que se pueden guardar como JSON. */
export interface World {
  version: typeof WORLD_VERSION;
  seed: number;
  /** Pasos transcurridos desde el comienzo. */
  step: number;
  random: RandomState;
  map: WorldMap;
  /** Por orden de casilla. */
  trees: Tree[];
  /** Hogueras encendidas, de la más antigua a la más reciente. */
  fires: Fire[];
  /** Chozas, también a medio hacer, por orden de construcción. */
  huts: Hut[];
  animals: Animal[];
  nextAnimalId: number;
  /** Por orden de nacimiento o llegada. */
  people: Person[];
  /** Por orden de muerte. */
  dead: DeadPerson[];
  nextPersonId: number;
  /** Habitantes pedidos desde fuera, por orden de petición, también los que ya han llegado. */
  guests: Guest[];
  /** Todo lo relevante que ha ocurrido, por orden. */
  events: WorldEvent[];
}

export function createWorld(seed: number, config: Config): World {
  const random = createRandom(seed);
  const map = generateMap(random, config);
  const people = createSettlers(random, config, map);
  const animals = placeAnimals(seed, map, config.animals, 0);
  const world: World = {
    version: WORLD_VERSION,
    seed,
    step: 0,
    random,
    map,
    trees: plantTrees(seed, map, config.trees),
    fires: [],
    huts: [],
    animals,
    nextAnimalId: animals.length + 1,
    people,
    dead: [],
    nextPersonId: people.length + 1,
    guests: [],
    events: [],
  };
  recordEvent(world, { type: 'arrival', people: people.map((person) => person.id), cause: null, interest: 100 });
  return world;
}

/** Avanza el mundo los pasos indicados, modificándolo. */
export function advance(world: World, config: Config, steps: number): void {
  for (let i = 0; i < steps; i++) {
    for (const rule of RULES) rule.step(world, config);
    world.step++;
  }
}
