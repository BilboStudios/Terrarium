import { type WorldMap, isWalkable } from './map.ts';
import { createRandom, randomInt, randomPick } from './random.ts';

export interface Tree {
  /** Casilla que ocupa. No corta el paso. */
  cell: number;
  /** Ramas que se pueden coger. */
  wood: number;
  /** Pasos que lleva creciendo la siguiente rama. */
  growth: number;
}

export interface TreeConfig {
  /** Arboledas y cuántos árboles intenta colocar en cada una. */
  groves: number;
  treesPerGrove: number;
  groveRadius: number;
  maxWood: number;
  /** Pasos que tarda en crecer una rama. */
  stepsPerWood: number;
}

/** Para que su azar no sea el mismo que el del mapa, que sale de la misma semilla. */
const SEED_OFFSET = 7919;

/** Planta las arboledas donde no hay arbustos. Usa su propio azar, así que sirve también para mundos ya empezados. */
export function plantTrees(seed: number, map: WorldMap, config: TreeConfig): Tree[] {
  const random = createRandom(seed + SEED_OFFSET);
  const { width, height } = map;
  const taken = new Set(map.bushes.map(({ cell }) => cell));
  const grass = [...map.terrain].flatMap((_, cell) => (isWalkable(map, cell) && !taken.has(cell) ? [cell] : []));
  const cells = new Set<number>();
  for (let i = 0; i < config.groves && grass.length > 0; i++) {
    const centre = randomPick(random, grass);
    for (let j = 0; j < config.treesPerGrove; j++) {
      const x = (centre % width) + randomInt(random, -config.groveRadius, config.groveRadius);
      const y = Math.floor(centre / width) + randomInt(random, -config.groveRadius, config.groveRadius);
      const cell = y * width + x;
      if (x >= 0 && x < width && y >= 0 && y < height && isWalkable(map, cell) && !taken.has(cell)) cells.add(cell);
    }
  }
  return [...cells].sort((a, b) => a - b).map((cell) => ({ cell, wood: config.maxWood, growth: 0 }));
}
