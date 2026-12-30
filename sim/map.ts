import type { Config, MapConfig } from './config.ts';
import { randomFloat, randomInt, randomPick, type RandomState } from './random.ts';

export const GRASS = '.';
export const WATER = '~';

export interface Bush {
  /** Casilla que ocupa. */
  cell: number;
  food: number;
  /** Pasos que lleva creciendo la siguiente unidad de comida. */
  growth: number;
}

/** Las casillas se numeran por filas: `y * width + x`. */
export interface WorldMap {
  width: number;
  height: number;
  /** Un carácter por casilla. */
  terrain: string;
  bushes: Bush[];
}

export function isWalkable(map: WorldMap, cell: number): boolean {
  return map.terrain[cell] === GRASS;
}

/** Casillas entre dos puntos, contando las diagonales como una. */
export function distanceBetweenCells({ width }: Pick<WorldMap, 'width'>, a: number, b: number): number {
  const dx = Math.abs((a % width) - (b % width));
  const dy = Math.abs(Math.floor(a / width) - Math.floor(b / width));
  return Math.max(dx, dy);
}

/** Casillas vecinas en horizontal y vertical, siempre en el mismo orden. */
export function neighbours(width: number, height: number, cell: number): number[] {
  const x = cell % width;
  const result: number[] = [];
  if (cell >= width) result.push(cell - width);
  if (x < width - 1) result.push(cell + 1);
  if (cell < width * (height - 1)) result.push(cell + width);
  if (x > 0) result.push(cell - 1);
  return result;
}

/** Genera un mapa en el que toda la hierba está comunicada, así que siempre se llega a los arbustos. */
export function generateMap(random: RandomState, config: Config): WorldMap {
  const { width, height } = config.map;
  const terrain = keepLargestMeadow(generateTerrain(random, config.map), width, height);
  return { width, height, terrain: terrain.join(''), bushes: placeBushes(random, config, terrain) };
}

function generateTerrain(random: RandomState, config: MapConfig): string[] {
  const { width, height, featureSize, waterShare } = config;
  const coarse = noise(random, width, height, featureSize);
  const fine = noise(random, width, height, featureSize / 3);
  const heights = coarse.map((value, cell) => value + (fine[cell] ?? 0) * 0.35);
  const sorted = [...heights].sort((a, b) => a - b);
  const waterLevel = sorted[Math.floor(sorted.length * waterShare)] ?? 0;
  return heights.map((value) => (value < waterLevel ? WATER : GRASS));
}

/** Ruido suave: valores al azar en una rejilla ancha, interpolados entre medias. */
function noise(random: RandomState, width: number, height: number, size: number): number[] {
  const columns = Math.ceil(width / size) + 2;
  const rows = Math.ceil(height / size) + 2;
  const grid = Array.from({ length: columns * rows }, () => randomFloat(random));
  const at = (column: number, row: number) => grid[row * columns + column] ?? 0;
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const values: number[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const column = Math.floor(x / size);
      const row = Math.floor(y / size);
      const tx = smooth(x / size - column);
      const ty = smooth(y / size - row);
      const top = at(column, row) * (1 - tx) + at(column + 1, row) * tx;
      const bottom = at(column, row + 1) * (1 - tx) + at(column + 1, row + 1) * tx;
      values.push(top * (1 - ty) + bottom * ty);
    }
  }
  return values;
}

/** Convierte en agua las zonas de hierba aisladas de la mayor. */
function keepLargestMeadow(terrain: string[], width: number, height: number): string[] {
  const visited = new Set<number>();
  let largest: Set<number> = new Set();
  for (let start = 0; start < terrain.length; start++) {
    if (terrain[start] !== GRASS || visited.has(start)) continue;
    const meadow = new Set([start]);
    // Un Set admite añadir elementos mientras se recorre.
    for (const cell of meadow) {
      visited.add(cell);
      for (const next of neighbours(width, height, cell)) if (terrain[next] === GRASS) meadow.add(next);
    }
    if (meadow.size > largest.size) largest = meadow;
  }
  return terrain.map((_, cell) => (largest.has(cell) ? GRASS : WATER));
}

function placeBushes(random: RandomState, config: Config, terrain: string[]): Bush[] {
  const { width, height, thickets, bushesPerThicket, thicketRadius } = config.map;
  const grass = [...terrain.keys()].filter((cell) => terrain[cell] === GRASS);
  const cells = new Set<number>();
  for (let i = 0; i < thickets; i++) {
    const centre = randomPick(random, grass);
    cells.add(centre);
    for (let j = 1; j < bushesPerThicket; j++) {
      const x = (centre % width) + randomInt(random, -thicketRadius, thicketRadius);
      const y = Math.floor(centre / width) + randomInt(random, -thicketRadius, thicketRadius);
      const cell = y * width + x;
      if (x >= 0 && x < width && y >= 0 && y < height && terrain[cell] === GRASS) cells.add(cell);
    }
  }
  return [...cells]
    .sort((a, b) => a - b)
    .map((cell) => ({ cell, food: config.bushes.maxFood, growth: 0 }));
}
