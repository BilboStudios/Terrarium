import { recordEvent } from '../events.ts';
import { isWalkable } from '../map.ts';
import { findPath } from '../path.ts';
import type { Person } from '../person.ts';
import { randomPick } from '../random.ts';
import type { World } from '../world.ts';

/** Un grupo entra por el borde del mapa y camina hasta donde ve a alguien. Si no hay por dónde, no llega nadie. */
export function enterFromOutside(world: World, createGroup: (cell: number) => Person[]): void {
  const { map, random } = world;
  const edge = [...map.terrain].flatMap((_, cell) => {
    const x = cell % map.width;
    const y = Math.floor(cell / map.width);
    const atEdge = x === 0 || y === 0 || x === map.width - 1 || y === map.height - 1;
    return atEdge && isWalkable(map, cell) ? [cell] : [];
  });
  if (edge.length === 0) return;
  const cell = randomPick(random, edge);
  const goal = randomPick(random, world.people).cell;
  const group = createGroup(cell);
  for (const person of group) {
    person.path = findPath(map, cell, goal) ?? [];
    person.activity = 'arrive';
  }
  world.people.push(...group);
  recordEvent(world, { type: 'strangers', people: group.map(({ id }) => id), cause: null, interest: 65 });
}
