import { STEPS_PER_DAY } from '../clock.ts';
import { recordEvent } from '../events.ts';
import { isWalkable } from '../map.ts';
import { findPath } from '../path.ts';
import { createAdult } from '../person.ts';
import { randomChance, randomInt, randomPick } from '../random.ts';
import type { Rule } from './rule.ts';

/** De vez en cuando llega gente de fuera por el borde del mapa y camina hasta donde ve a alguien. A un mundo vacío no viene nadie. */
export const strangers: Rule = {
  name: 'strangers',
  step(world, config) {
    const { chancePerDay, crowd, maxGroup, minAge, maxAge, arrivalHour } = config.strangers;
    if (world.step % STEPS_PER_DAY !== (arrivalHour * STEPS_PER_DAY) / 24 || world.people.length === 0) return;
    if (!randomChance(world.random, chancePerDay * Math.max(0, 1 - world.people.length / crowd))) return;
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
    const group = Array.from({ length: randomInt(random, 1, maxGroup) }, () => {
      const person = createAdult(random, { id: world.nextPersonId++, step: world.step, minAge, maxAge }, () => cell);
      person.path = findPath(map, cell, goal) ?? [];
      person.activity = 'arrive';
      return person;
    });
    world.people.push(...group);
    recordEvent(world, { type: 'strangers', people: group.map(({ id }) => id), cause: null, interest: 65 });
  },
};
