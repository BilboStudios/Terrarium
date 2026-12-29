import { DAYS_PER_YEAR, MINUTES_PER_STEP } from '../sim/clock.ts';
import type { Config } from '../sim/config.ts';
import { WATER } from '../sim/map.ts';
import { advance, type World } from '../sim/world.ts';
import { type RecordedPerson, type Recording, RECORDING_VERSION } from '../web/recording.ts';

/** Avanza el mundo y apunta lo que necesita la vista. El primer instante es el estado de partida. */
export function record(world: World, config: Config, steps: number): Recording {
  const { width, height, terrain, bushes } = world.map;
  const recording: Recording = {
    version: RECORDING_VERSION,
    startStep: world.step,
    frames: steps + 1,
    time: { minutesPerStep: MINUTES_PER_STEP, daysPerYear: DAYS_PER_YEAR },
    map: { width, height, water: WATER, terrain },
    bushes: bushes.map(({ cell, food }) => ({ cell, food })),
    bushChanges: [],
    people: [],
  };
  const people = new Map<number, RecordedPerson>();
  const food = bushes.map((bush) => bush.food);
  for (let frame = 0; frame <= steps; frame++) {
    if (frame > 0) advance(world, config, 1);
    for (const { id, sex, cell, activity } of world.people) {
      let person = people.get(id);
      if (!person) {
        person = { id, sex, from: frame, cells: [], activities: [] };
        people.set(id, person);
        recording.people.push(person);
      }
      person.cells.push(cell);
      if (activity !== null && person.activities.at(-1)?.[1] !== activity) person.activities.push([frame, activity]);
    }
    world.map.bushes.forEach((bush, i) => {
      if (bush.food === food[i]) return;
      food[i] = bush.food;
      recording.bushChanges.push([frame, i, bush.food]);
    });
  }
  return recording;
}
