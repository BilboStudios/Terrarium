import { momentAt } from '../clock.ts';
import { isFireTime } from '../fires.ts';
import { distanceBetweenCells } from '../map.ts';
import { findPath } from '../path.ts';
import type { Person } from '../person.ts';
import type { Tree } from '../trees.ts';
import type { World } from '../world.ts';
import type { Action } from './action.ts';

/** Ir de día al árbol más cercano y cargar con ramas para la noche. */
export const gatherWood: Action = {
  name: 'gather-wood',
  evaluate(person, world, config) {
    const { score, maxCarried, radius, distanceWeight } = config.gatherWood;
    if (person.wood >= maxCarried || isFireTime(momentAt(world.step).hour, config)) return null;
    const nearest = nearestTree(person, world);
    if (!nearest || nearest.distance > radius) return null;
    const { distance } = nearest;
    return { score: score - distance * distanceWeight, reasons: { wood: person.wood, distance } };
  },
  start(person, world) {
    const nearest = nearestTree(person, world);
    person.path = (nearest && findPath(world.map, person.cell, nearest.tree.cell)) ?? [];
  },
  step(person, world, config) {
    if (person.path.length > 0) return false;
    const tree = world.trees.find(({ cell }) => cell === person.cell);
    if (!tree || tree.wood === 0) return true;
    tree.wood--;
    person.wood++;
    return person.wood >= config.gatherWood.maxCarried;
  },
};

function nearestTree(person: Person, world: World): { tree: Tree; distance: number } | null {
  let nearest: { tree: Tree; distance: number } | null = null;
  for (const tree of world.trees) {
    if (tree.wood === 0) continue;
    const distance = distanceBetweenCells(world.map, person.cell, tree.cell);
    if (!nearest || distance < nearest.distance) nearest = { tree, distance };
  }
  return nearest;
}
