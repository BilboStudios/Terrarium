import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { STEPS_PER_YEAR } from './clock.ts';
import { DEFAULT_CONFIG } from './config.ts';
import { findEvent, recordEvent } from './events.ts';
import { nextNaming } from './nicknames.ts';
import type { Person } from './person.ts';
import { nicknames } from './rules/nicknames.ts';
import { deserializeWorld } from './save.ts';
import { advance, createWorld } from './world.ts';

const config = DEFAULT_CONFIG;

function relate(from: Person, to: Person, affinity: number) {
  from.relations.push({ person: to.id, affinity, bond: null });
}

test('se gana al llegar al umbral, y se lo pone quien más siente por esa persona', () => {
  const world = createWorld(1, config);
  world.step = 72;
  const [a, b, c] = world.people as [Person, Person, Person];
  const give = () => recordEvent(world, { type: 'shared-food', people: [a.id, b.id], cause: null, interest: 15 });
  for (let i = 1; i < config.nicknames.needed.gifts; i++) give();
  relate(b, a, 20);
  relate(c, a, -30);
  assert.equal(nextNaming(world, config), null);
  const last = give();
  nicknames.step(world, config);
  assert.equal(a.nickname?.merit, 'gifts');
  const event = findEvent(world, a.nickname?.event ?? 0);
  assert.deepEqual([event.type, event.people, event.cause], ['nickname', [a.id, c.id], last]);
  assert.equal(nextNaming(world, config), null, 'solo hay uno por persona');
});

test('sin nadie que le conozca no hay mote', () => {
  const world = createWorld(1, config);
  recordEvent(world, { type: 'first-fire', people: [1], cause: null, interest: 95 });
  assert.equal(nextNaming(world, config), null);
  relate(world.people[1] as Person, world.people[0] as Person, 1);
  assert.equal(nextNaming(world, config)?.merit, 'fire');
});

test('con los años hay motes, ninguno repetido entre vivos y todos con su suceso', () => {
  const world = createWorld(4, config);
  advance(world, config, 10 * STEPS_PER_YEAR);
  const named = world.people.filter(({ nickname }) => nickname);
  assert.ok(named.length >= 8 && named.length < world.people.length / 2, `${named.length}`);
  assert.equal(new Set(named.map(({ nickname }) => `${nickname?.merit}${nickname?.variant}`)).size, named.length);
  for (const person of [...named, ...world.dead.filter(({ nickname }) => nickname)]) {
    const event = findEvent(world, person.nickname?.event ?? 0);
    assert.equal(event.type, 'nickname');
    assert.equal(event.people[0], person.id);
  }
});

test('un mundo anterior sigue igual, todavía sin motes', () => {
  const text = readFileSync(join(import.meta.dirname, 'fixtures/world-v9.json'), 'utf8');
  const { version, people, ...after } = deserializeWorld(text);
  const { version: previous, people: before, ...rest } = JSON.parse(text);
  assert.ok(version > previous);
  assert.partialDeepStrictEqual(after, rest);
  assert.partialDeepStrictEqual(people, before.map((person: object) => ({ ...person, nickname: null })));
});
