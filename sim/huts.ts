import type { Config } from './config.ts';
import { distanceBetweenCells, isWalkable } from './map.ts';
import type { Person } from './person.ts';
import type { World } from './world.ts';

export interface Hut {
  /** Casilla de la puerta. Identifica a la choza y no corta el paso. */
  cell: number;
  /** Leña puesta. Está terminada cuando llega a la necesaria. */
  wood: number;
  /** Null si no queda nadie de la familia: entonces se va cayendo. */
  owner: number | null;
}

export function isBuilt(hut: Hut, config: Config): boolean {
  return hut.wood >= config.huts.woodNeeded;
}

/** La choza propia o de la pareja, terminada o no. */
export function ownHut(world: World, person: Person): Hut | null {
  return hutOf(world, person.id) ?? hutOf(world, person.partner);
}

/** Donde puede dormir: la suya, la de su pareja o la de sus padres, si está terminada. */
export function homeOf(world: World, person: Person, config: Config): Hut | null {
  for (const owner of [person.id, person.partner, person.mother, person.father]) {
    const hut = hutOf(world, owner);
    if (hut && isBuilt(hut, config)) return hut;
  }
  return null;
}

function hutOf(world: World, owner: number | null): Hut | null {
  return owner === null ? null : (world.huts.find((hut) => hut.owner === owner) ?? null);
}

/** El mejor sitio cercano para una choza: despejado y, si ya hay otras, lo más junto a ellas que se pueda. */
export function findHutSite(world: World, from: number, config: Config): number | null {
  const { siteRadius, spacing, neighbourRadius } = config.huts;
  const { map, huts } = world;
  const { width, height } = map;
  const fromX = from % width;
  const fromY = Math.floor(from / width);
  const taken = new Set([...map.bushes, ...world.trees, ...world.fires].map(({ cell }) => cell));
  const trees = new Set(world.trees.map(({ cell }) => cell));
  const near = huts.filter(({ cell }) => distanceBetweenCells(map, from, cell) <= neighbourRadius);
  let best: { cell: number; score: number } | null = null;
  for (let y = Math.max(1, fromY - siteRadius); y <= Math.min(height - 1, fromY + siteRadius); y++) {
    for (let x = Math.max(1, fromX - siteRadius); x <= Math.min(width - 2, fromX + siteRadius); x++) {
      const cell = y * width + x;
      // Ocupa tres casillas de ancho y dos de fondo.
      const ground = [cell - 1, cell, cell + 1, cell - width - 1, cell - width, cell - width + 1];
      if (!ground.every((part) => isWalkable(map, part) && !taken.has(part))) continue;
      // Delante no puede haber nada alto, para que no la tape.
      const front = [-1, 0, 1].flatMap((side) => [cell + side + width, cell + side + width * 2]);
      if (front.some((part) => trees.has(part))) continue;
      if (huts.some((hut) => distanceBetweenCells(map, cell, hut.cell) < spacing)) continue;
      const toOthers = Math.min(neighbourRadius, ...near.map((hut) => distanceBetweenCells(map, cell, hut.cell)));
      const score = distanceBetweenCells(map, from, cell) + toOthers * 2;
      if (!best || score < best.score) best = { cell, score };
    }
  }
  return best?.cell ?? null;
}
