import { momentAt } from '../clock.ts';
import { isFireTime, nearestFire } from '../fires.ts';
import { distanceBetweenCells, isWalkable } from '../map.ts';
import { findPath } from '../path.ts';
import { randomChance, randomPick } from '../random.ts';
import type { World } from '../world.ts';
import type { Action } from './action.ts';

/** Sentarse junto a la hoguera más cercana y echarle la leña que lleve. Con hambre apetece menos: primero se cena. */
export const warmUp: Action = {
  name: 'warm-up',
  evaluate(person, world, config) {
    const { warmScore, sociabilityWeight, hungerWeight, radius } = config.fires;
    const nearest = nearestFire(world, person.cell);
    if (!nearest || nearest.distance > radius || !isFireTime(momentAt(world.step).hour, config)) return null;
    const { hunger } = person;
    const { sociability } = person.traits;
    const score = warmScore + sociability * sociabilityWeight - hunger * hungerWeight;
    return { score, reasons: { sociability, hunger, distance: nearest.distance } };
  },
  start(person, world, config) {
    person.path = [];
    const nearest = nearestFire(world, person.cell);
    if (!nearest || isSeat(nearest.distance, config.fires.seats)) return;
    const seat = freeSeat(world, nearest.fire.cell, config.fires.seats);
    if (seat !== null) person.path = findPath(world.map, person.cell, seat) ?? [];
  },
  step(person, world, config) {
    if (person.path.length > 0) return false;
    const { seats, stepsPerWood, maxFuel, endChance } = config.fires;
    const nearest = nearestFire(world, person.cell);
    if (!nearest || nearest.distance > seats) return true;
    if (person.wood > 0 && nearest.fire.fuel + stepsPerWood <= maxFuel) {
      person.wood--;
      nearest.fire.fuel += stepsPerWood;
    }
    return randomChance(world.random, endChance);
  },
};

const isSeat = (distance: number, seats: number) => distance >= 1 && distance <= seats;

/** Un sitio al azar alrededor del fuego, libre si queda alguno. */
function freeSeat(world: World, fire: number, seats: number): number | null {
  const { width, height } = world.map;
  const around: number[] = [];
  for (let y = Math.floor(fire / width) - seats; y <= Math.floor(fire / width) + seats; y++) {
    for (let x = (fire % width) - seats; x <= (fire % width) + seats; x++) {
      const cell = y * width + x;
      if (x < 0 || x >= width || y < 0 || y >= height || !isWalkable(world.map, cell)) continue;
      if (isSeat(distanceBetweenCells(world.map, cell, fire), seats)) around.push(cell);
    }
  }
  // También cuenta el sitio al que ya va alguien.
  const taken = new Set(world.people.map((person) => person.path.at(-1) ?? person.cell));
  const free = around.filter((cell) => !taken.has(cell));
  const options = free.length > 0 ? free : around;
  return options.length > 0 ? randomPick(world.random, options) : null;
}
