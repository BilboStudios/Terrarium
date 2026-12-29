import type { NewEvent } from '../events.ts';
import type { Person } from '../person.ts';
import { randomInt } from '../random.ts';
import { changeAffinity } from '../relations.ts';
import type { Rule } from './rule.ts';

/** Si varios comen del mismo arbusto y no hay para todos, se enfrentan: se queda el más decidido. */
export const dispute: Rule = {
  name: 'dispute',
  step(world, config) {
    const eaters = new Map<number, Person[]>();
    for (const person of world.people) {
      if (person.activity !== 'eat') continue;
      const group = eaters.get(person.cell);
      if (group) group.push(person);
      else eaters.set(person.cell, [person]);
    }
    for (const bush of world.map.bushes) {
      const group = eaters.get(bush.cell) ?? [];
      if (group.length < 2 || bush.food >= group.length) continue;
      const ranking = group
        .map((person) => ({ person, resolve: person.traits.courage + randomInt(world.random, 0, 50) }))
        .sort((a, b) => b.resolve - a.resolve || a.person.id - b.person.id);
      const winner = ranking[0]?.person;
      if (!winner) continue;
      for (const { person: loser } of ranking.slice(1)) {
        const event: NewEvent = { type: 'dispute', people: [winner.id, loser.id], cause: null, interest: 15 };
        const anger = (person: Person) => -config.dispute.anger * (0.5 + person.traits.temper / 100);
        changeAffinity(world, config, loser, winner, anger(loser), event);
        changeAffinity(world, config, winner, loser, anger(winner) / 2, event);
        loser.activity = null;
      }
    }
  },
};
