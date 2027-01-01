import { DAYS_PER_YEAR, MINUTES_PER_STEP, STEPS_PER_DAY } from '../sim/clock.ts';
import type { Config } from '../sim/config.ts';
import type { WorldEvent } from '../sim/events.ts';
import { isAdult, isInfant } from '../sim/family.ts';
import { WATER } from '../sim/map.ts';
import { ageInYears, type Person } from '../sim/person.ts';
import { advance, type World } from '../sim/world.ts';
import { peopleRefs, toNews, toRef } from './people.ts';
import { type LifeStage, type NewsItem, type RecordedAnimal, type RecordedPerson, type Recording, RECORDING_VERSION } from '../web/recording.ts';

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
    trees: world.trees.map(({ cell, wood }) => ({ cell, wood })),
    treeChanges: [],
    fires: [],
    hutWood: config.huts.woodNeeded,
    huts: [],
    hutChanges: [],
    people: [],
    news: [],
  };
  const startStep = world.step;
  const animals = new Map<number, RecordedAnimal>();
  const people = new Map<number, RecordedPerson>();
  const food = bushes.map((bush) => bush.food);
  const wood = world.trees.map((tree) => tree.wood);
  const standing = new Map<number, { index: number; wood: number }>();
  const burning = new Map<number, Recording['fires'][number]>();
  for (let frame = 0; frame <= steps; frame++) {
    if (frame > 0) advance(world, config, 1);
    for (const resident of world.people) {
      const { id, sex, cell, look } = resident;
      let person = people.get(id);
      if (!person) {
        person = { id, sex, ...(look && { look }), stage: lifeStage(resident, world, config), from: frame, cells: [], activities: [] };
        people.set(id, person);
        recording.people.push(person);
      }
      person.cells.push(cell);
      const doing = whatDoing(resident);
      const last = person.activities.at(-1);
      if (last?.[1] !== doing.activity || last[2] !== doing.other) {
        person.activities.push([frame, doing.activity, doing.other, doing.reasons]);
      }
    }
    recordAnimals(world, config, frame, startStep, animals);
    world.map.bushes.forEach((bush, i) => {
      if (bush.food === food[i]) return;
      food[i] = bush.food;
      recording.bushChanges.push([frame, i, bush.food]);
    });
    world.trees.forEach((tree, i) => {
      if (tree.wood === wood[i]) return;
      wood[i] = tree.wood;
      recording.treeChanges.push([frame, i, tree.wood]);
    });
    const huts = new Map(world.huts.map((hut) => [hut.cell, hut.wood]));
    for (const [cell, { index }] of standing) {
      if (huts.has(cell)) continue;
      const fallen = recording.huts[index];
      if (fallen) fallen.to = frame;
      standing.delete(cell);
    }
    for (const [cell, wood] of huts) {
      const known = standing.get(cell);
      if (!known) {
        standing.set(cell, { index: recording.huts.length, wood });
        recording.huts.push({ cell, wood, from: frame, to: null });
      } else if (known.wood !== wood) {
        known.wood = wood;
        recording.hutChanges.push([frame, known.index, wood]);
      }
    }
    const lit = new Set(world.fires.map(({ cell }) => cell));
    for (const [cell, fire] of burning) {
      if (lit.has(cell)) continue;
      fire.to = frame;
      burning.delete(cell);
    }
    for (const cell of lit) {
      if (burning.has(cell)) continue;
      const fire = { cell, from: frame, to: null };
      burning.set(cell, fire);
      recording.fires.push(fire);
    }
  }
  recording.animals = [...animals.values()];
  // Los motes se apuntan al final, con el momento en que se los pusieron.
  for (const resident of [...world.people, ...world.dead]) {
    const { nickname } = toRef(world, resident);
    const person = people.get(resident.id);
    if (person && nickname) person.nickname = nickname;
  }
  recording.news = latestNews(world, startStep);
  return recording;
}

/** Solo se apunta cuándo se mueven, porque casi siempre están quietos. */
function recordAnimals(world: World, config: Config, frame: number, startStep: number, animals: Map<number, RecordedAnimal>): void {
  const alive = new Set<number>();
  for (const { id, species, bornAt, cell } of world.animals) {
    alive.add(id);
    let animal = animals.get(id);
    if (!animal) {
      const grownAt = bornAt + config.animals[species].growingDays * STEPS_PER_DAY - startStep;
      animal = { id, species, grownAt, to: null, moves: [] };
      animals.set(id, animal);
    }
    if (animal.moves.at(-1)?.[1] !== cell) animal.moves.push([frame, cell]);
  }
  for (const animal of animals.values()) if (animal.to === null && !alive.has(animal.id)) animal.to = frame;
}

/** Qué hace alguien, con quién y qué pesó en su decisión. */
function whatDoing({ activity, target, carer, decision }: Person) {
  if (carer !== null) return { activity: 'carried', other: carer, reasons: {} };
  const reasons: Record<string, number> = {};
  if (decision && decision.chosen === activity) {
    const chosen = decision.options.find(({ action }) => action === activity);
    for (const [name, value] of Object.entries(chosen?.reasons ?? {})) reasons[name] = Math.round(value);
  }
  return { activity, other: target, reasons };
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
  const refs = peopleRefs(world);
  return news.reverse().map((event) => toNews(world, event, refs));
}
