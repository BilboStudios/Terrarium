import type { Config } from './config.ts';
import { generateMap, type WorldMap } from './map.ts';
import { createRandom, type RandomState } from './random.ts';
import { RULES } from './rules/index.ts';

/** Versión de la forma del estado. Al cambiarla, añade la migración en `save.ts`. */
export const WORLD_VERSION = 1;

/** Todo el estado del mundo. Solo contiene datos que se pueden guardar como JSON. */
export interface World {
  version: typeof WORLD_VERSION;
  seed: number;
  /** Pasos transcurridos desde el comienzo. */
  step: number;
  random: RandomState;
  map: WorldMap;
}

export function createWorld(seed: number, config: Config): World {
  const random = createRandom(seed);
  return { version: WORLD_VERSION, seed, step: 0, map: generateMap(random, config), random };
}

/** Avanza el mundo los pasos indicados, modificándolo. */
export function advance(world: World, config: Config, steps: number): void {
  for (let i = 0; i < steps; i++) {
    for (const rule of RULES) rule.step(world, config);
    world.step++;
  }
}
