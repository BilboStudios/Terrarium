import { type Animal, cellNear, stepTowards } from '../animals.ts';
import { momentAt } from '../clock.ts';
import { distanceBetweenCells } from '../map.ts';
import type { Person } from '../person.ts';
import { randomChance, randomPick } from '../random.ts';
import type { World } from '../world.ts';
import type { Rule } from './rule.ts';

/** Lado de las zonas en que se reparte a la gente para no comparar a cada animal con todos. */
const ZONE = 8;
/** Casillas que se mueve al pasear, y a las que ve a los de su especie para no alejarse. */
const ROAM_RADIUS = 5;
const HERD_RADIUS = 14;

/** De día los animales pastan, pasean cerca de los suyos y huyen de la gente. De noche se quedan quietos. */
export const graze: Rule = {
  name: 'graze',
  step(world, config) {
    const { hour } = momentAt(world.step);
    if (hour < config.sleep.nightEnd || hour >= config.sleep.nightStart) return;
    const crowd = byZone(world);
    for (const animal of world.animals) {
      const { fear, alertness, roamChance } = config.animals[animal.species];
      const threat = nearestPerson(world, crowd, animal.cell, fear);
      if (threat) {
        animal.goal = null;
        if (randomChance(world.random, alertness)) {
          animal.cell = stepTowards(world.map, animal.cell, threat.cell, true) ?? animal.cell;
        }
        continue;
      }
      if (animal.goal === null) {
        if (!randomChance(world.random, roamChance)) continue;
        animal.goal = cellNear(world.random, world.map, herdCell(world, animal), ROAM_RADIUS);
      }
      const next = animal.goal === null ? null : stepTowards(world.map, animal.cell, animal.goal, false);
      if (next === null) animal.goal = null;
      else animal.cell = next;
    }
  },
};

/** Dónde está alguno de los suyos que tenga a la vista, o él mismo. */
function herdCell(world: World, animal: Animal): number {
  const herd = world.animals.filter(
    ({ species, cell }) => species === animal.species && distanceBetweenCells(world.map, cell, animal.cell) <= HERD_RADIUS,
  );
  return randomPick(world.random, herd).cell;
}

const zoneOf = (x: number, y: number) => Math.floor(y / ZONE) * 1000 + Math.floor(x / ZONE);

function byZone({ map, people }: World): Map<number, Person[]> {
  const zones = new Map<number, Person[]>();
  for (const person of people) {
    if (person.activity === 'sleep') continue;
    const zone = zoneOf(person.cell % map.width, Math.floor(person.cell / map.width));
    const group = zones.get(zone);
    if (group) group.push(person);
    else zones.set(zone, [person]);
  }
  return zones;
}

function nearestPerson({ map }: World, zones: Map<number, Person[]>, cell: number, reach: number): Person | null {
  const x = cell % map.width;
  const y = Math.floor(cell / map.width);
  let nearest: { person: Person; distance: number } | null = null;
  for (let zy = Math.floor((y - reach) / ZONE); zy <= Math.floor((y + reach) / ZONE); zy++) {
    for (let zx = Math.floor((x - reach) / ZONE); zx <= Math.floor((x + reach) / ZONE); zx++) {
      for (const person of zones.get(zy * 1000 + zx) ?? []) {
        const distance = distanceBetweenCells(map, cell, person.cell);
        if (distance <= reach && (!nearest || distance < nearest.distance)) nearest = { person, distance };
      }
    }
  }
  return nearest?.person ?? null;
}
