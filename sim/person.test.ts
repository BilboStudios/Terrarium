import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STEPS_PER_DAY, STEPS_PER_YEAR } from './clock.ts';
import { DEFAULT_CONFIG } from './config.ts';
import { isWalkable, type WorldMap } from './map.ts';
import { findPath } from './path.ts';
import { ageInYears, TRAITS } from './person.ts';
import { advance, createWorld } from './world.ts';

const mapFrom = (...rows: string[]): WorldMap => ({
  width: rows[0]?.length ?? 0,
  height: rows.length,
  terrain: rows.join(''),
  bushes: [],
});

/** Comprueba que cada paso va a una casilla vecina de hierba, sin cruzar esquinas de agua. */
function assertValidPath(map: WorldMap, from: number, path: number[]): void {
  let cell = from;
  for (const next of path) {
    const dx = (next % map.width) - (cell % map.width);
    const dy = Math.floor(next / map.width) - Math.floor(cell / map.width);
    assert.equal(Math.max(Math.abs(dx), Math.abs(dy)), 1);
    assert.ok(isWalkable(map, next) && isWalkable(map, cell + dx) && isWalkable(map, cell + dy * map.width));
    cell = next;
  }
}

test('empiezan 50 habitantes con edad, sexo, carácter y sitio en tierra', () => {
  for (let seed = 0; seed < 30; seed++) {
    const { people, map } = createWorld(seed, DEFAULT_CONFIG);
    assert.equal(people.length, 50);
    assert.equal(new Set(people.map((person) => person.id)).size, 50);
    assert.equal(new Set(people.map((person) => person.sex)).size, 2);
    for (const person of people) {
      const age = ageInYears(person, 0);
      assert.ok(age >= 18 && age <= 45, `${age}`);
      assert.equal(ageInYears(person, STEPS_PER_YEAR), age + 1);
      assert.ok(isWalkable(map, person.cell));
      for (const trait of TRAITS) assert.ok(person.traits[trait] >= 0 && person.traits[trait] <= 100);
    }
  }
});

test('rodea el agua por el camino más corto', () => {
  const map = mapFrom(
    '.....', //
    '.~~~.',
    '...~.',
  );
  const path = findPath(map, 10, 14);
  assert.ok(path);
  assertValidPath(map, 10, path);
  assert.equal(path.at(-1), 14);
  assert.equal(path.length, 8);
});

test('no se bloquea con destinos imposibles', () => {
  const map = mapFrom(
    '..~..', //
    '..~..',
    '.~...',
  );
  assert.equal(findPath(map, 0, 4), null, 'otra orilla, solo unida por una esquina');
  assert.equal(findPath(map, 0, 2), null, 'agua');
  assert.deepEqual(findPath(map, 0, 0), []);
});

test('encuentra camino entre puntos al azar de mapas reales', () => {
  for (let seed = 0; seed < 20; seed++) {
    const { map, people } = createWorld(seed, DEFAULT_CONFIG);
    for (const [i, person] of people.entries()) {
      const target = map.bushes[i % map.bushes.length]?.cell ?? 0;
      const path = findPath(map, person.cell, target);
      assert.ok(path, `semilla ${seed}`);
      assertValidPath(map, person.cell, path);
      assert.equal(path.at(-1) ?? person.cell, target);
    }
  }
});

test('llegan a su destino andando y sin pisar el agua', () => {
  const world = createWorld(4, DEFAULT_CONFIG);
  const person = world.people[0];
  const target = world.map.bushes[0]?.cell;
  assert.ok(person && target !== undefined);
  person.path = findPath(world.map, person.cell, target) ?? [];
  person.activity = 'stroll'; // Ya está de camino: no decide otra cosa hasta llegar.
  const steps = person.path.length;
  assert.ok(steps > 0);
  advance(world, DEFAULT_CONFIG, steps);
  assert.equal(person.cell, target);
});

test('durante cinco días todos se mueven de casilla en casilla por tierra', () => {
  const world = createWorld(9, DEFAULT_CONFIG);
  const visited = world.people.map((person) => new Set([person.cell]));
  for (let step = 0; step < 5 * STEPS_PER_DAY; step++) {
    const before = world.people.map((person) => person.cell);
    advance(world, DEFAULT_CONFIG, 1);
    for (const [i, person] of world.people.entries()) {
      if (person.cell !== before[i]) assertValidPath(world.map, before[i] ?? 0, [person.cell]);
      visited[i]?.add(person.cell);
    }
  }
  assert.ok(visited.every((cells) => cells.size > 20));
});
