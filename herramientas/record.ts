import { DAYS_PER_YEAR, MINUTES_PER_STEP } from '../sim/clock.ts';
import type { Config } from '../sim/config.ts';
import { findEvent, type WorldEvent } from '../sim/events.ts';
import { isAdult, isInfant } from '../sim/family.ts';
import { WATER } from '../sim/map.ts';
import { ageInYears, type Person } from '../sim/person.ts';
import { advance, type World } from '../sim/world.ts';
import { type LifeStage, type NewsItem, type RecordedPerson, type Recording, RECORDING_VERSION } from '../web/recording.ts';

export const NEWS_INTEREST = 40;
/** Sucesos anteriores a la grabación que la acompañan, para no empezar sin contar nada. */
const EARLIER_NEWS = 8;
const ELDER_AGE = 60;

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
    news: [],
  };
  const startStep = world.step;
  const people = new Map<number, RecordedPerson>();
  const food = bushes.map((bush) => bush.food);
  for (let frame = 0; frame <= steps; frame++) {
    if (frame > 0) advance(world, config, 1);
    for (const resident of world.people) {
      const { id, sex, cell, activity } = resident;
      let person = people.get(id);
      if (!person) {
        person = { id, sex, stage: lifeStage(resident, world, config), from: frame, cells: [], activities: [] };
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
  recording.news = latestNews(world, startStep);
  return recording;
}

function lifeStage(person: Person, world: World, config: Config): LifeStage {
  if (isInfant(person, world.step, config)) return 'infant';
  if (!isAdult(person, world.step, config)) return 'child';
  return ageInYears(person, world.step) >= ELDER_AGE ? 'elder' : 'adult';
}

function latestNews(world: World, startStep: number): NewsItem[] {
  const news: WorldEvent[] = [];
  let earlier = 0;
  for (let i = world.events.length - 1; i >= 0 && earlier < EARLIER_NEWS; i--) {
    const event = world.events[i];
    if (!event || event.interest < NEWS_INTEREST) continue;
    news.push(event);
    if (event.step <= startStep) earlier++;
  }
  const sexOf = (id: number) => [...world.people, ...world.dead].find((person) => person.id === id)?.sex ?? 'female';
  return news.reverse().map(({ step, type, people, cause }) => ({
    step,
    type,
    cause: cause === null ? null : findEvent(world, cause).type,
    // En la llegada están todos: con contarlos basta.
    people: type === 'arrival' ? [] : people.map((id) => ({ id, sex: sexOf(id) })),
  }));
}
