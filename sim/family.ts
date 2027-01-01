import { STEPS_PER_YEAR } from './clock.ts';
import type { Config } from './config.ts';
import { recordEvent } from './events.ts';
import { ageInYears, type Person, TRAITS, type Traits } from './person.ts';
import { randomChance, randomFloat, randomInt } from './random.ts';
import type { World } from './world.ts';

export function findPerson(world: World, id: number | null): Person | undefined {
  return id === null ? undefined : world.people.find((person) => person.id === id);
}

export function isInfant(person: Person, step: number, config: Config): boolean {
  return step - person.bornAt < config.childhood.infantYears * STEPS_PER_YEAR;
}

export function isAdult(person: Person, step: number, config: Config): boolean {
  return ageInYears(person, step) >= config.childhood.adultAge;
}

function isChildOf(child: Person, parent: Person): boolean {
  return child.mother === parent.id || child.father === parent.id;
}

/** Padres, hijos o hermanos, también si solo comparten a uno de los padres. */
export function isCloseFamily(a: Person, b: Person): boolean {
  const siblings =
    (a.mother !== null && a.mother === b.mother) || (a.father !== null && a.father === b.father);
  return siblings || isChildOf(a, b) || isChildOf(b, a);
}

/** Cada rasgo sale en parte de los padres y en parte del azar. */
export function inheritTraits(world: World, config: Config, mother: Traits, father: Traits): Traits {
  const { inherited } = config.childhood;
  const traits = {} as Traits;
  for (const trait of TRAITS) {
    const share = randomFloat(world.random);
    const fromParents = mother[trait] * share + father[trait] * (1 - share);
    traits[trait] = Math.round(fromParents * inherited + randomInt(world.random, 0, 100) * (1 - inherited));
  }
  return traits;
}

export function giveBirth(world: World, config: Config, mother: Person): void {
  const { pregnancy } = mother;
  if (!pregnancy) return;
  const baby: Person = {
    id: world.nextPersonId++,
    sex: randomChance(world.random, 0.5) ? 'female' : 'male',
    bornAt: world.step,
    mother: mother.id,
    father: pregnancy.father,
    partner: null,
    pregnancy: null,
    carer: mother.id,
    nickname: null,
    traits: inheritTraits(world, config, mother.traits, pregnancy.fatherTraits),
    look: null,
    cell: mother.cell,
    path: [],
    hunger: 0,
    tiredness: 0,
    wood: 0,
    starving: null,
    activity: null,
    decision: null,
    target: null,
    prey: null,
    relations: [],
  };
  mother.pregnancy = null;
  world.people.push(baby);
  recordEvent(world, {
    type: 'birth',
    people: [baby.id, mother.id, pregnancy.father],
    cause: pregnancy.event,
    interest: 50,
  });
}

/** Mueren a causa del suceso indicado. De sus relaciones solo se conservan las que importaban. */
export function die(world: World, person: Person, cause: number): void {
  recordEvent(world, { type: 'death', people: [person.id], cause, interest: 70 });
  world.people = world.people.filter((other) => other !== person);
  world.dead.push({
    ...person,
    path: [],
    activity: null,
    decision: null,
    target: null,
    prey: null,
    relations: person.relations.filter(({ bond }) => bond !== null),
    diedAt: world.step,
  });
  for (const other of world.people) {
    if (other.partner === person.id) other.partner = null;
    if (other.carer === person.id) other.carer = null;
    other.relations = other.relations.filter((relation) => relation.person !== person.id || relation.bond !== null);
  }
}
