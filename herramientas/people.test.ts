import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STEPS_PER_YEAR } from '../sim/clock.ts';
import { DEFAULT_CONFIG } from '../sim/config.ts';
import { advance, createWorld } from '../sim/world.ts';
import { PHRASES } from '../web/news.ts';
import { lifeAt } from '../web/person.ts';
import { lifeStories } from './people.ts';

const world = createWorld(1, DEFAULT_CONFIG);
advance(world, DEFAULT_CONFIG, 25 * STEPS_PER_YEAR);
const stories = lifeStories(world);
const ids = (refs: ReadonlyArray<{ id: number }>) => refs.map(({ id }) => id).sort((a, b) => a - b);

test('la ficha dice lo mismo que el mundo sobre pareja, hijos, amigos y enemigos', () => {
  assert.ok(world.dead.length > 0 && world.people.some(({ partner }) => partner !== null));
  assert.equal(stories.length, world.people.length + world.dead.length);
  const everyone = [...world.people, ...world.dead];
  for (const person of everyone) {
    const file = stories.find(({ id }) => id === person.id);
    const life = file && lifeAt(file, world.step);
    assert.ok(file && life);
    const bonded = (bond: string) => ids(person.relations.filter((r) => r.bond === bond).map((r) => ({ id: r.person })));
    assert.deepEqual(ids(life.friends), bonded('friend'));
    assert.deepEqual(ids(life.enemies), bonded('enemy'));
    assert.deepEqual(ids(life.children), ids(everyone.filter(({ mother, father }) => mother === person.id || father === person.id)));
    assert.equal(life.partner?.id ?? null, person.partner, `pareja de ${person.id}`);
    assert.equal(life.death !== null, world.dead.some(({ id }) => id === person.id));
  }
});

test('no cuenta nada que todavía no haya ocurrido', () => {
  const dead = stories.find(({ id }) => id === world.dead[0]?.id);
  const diedAt = world.dead[0]?.diedAt ?? 0;
  assert.ok(dead);
  assert.equal(lifeAt(dead, diedAt - 1)?.death, null);
  assert.ok(lifeAt(dead, diedAt)?.death);
  const born = stories.find(({ bornAt }) => bornAt > 0);
  assert.ok(born);
  assert.equal(lifeAt(born, born.bornAt - 1), null);
});

test('todo lo que aparece en una vida tiene su frase', () => {
  const types = new Set(stories.flatMap(({ events }) => events.map(({ type }) => type)));
  for (const type of types) for (const phrases of Object.values(PHRASES)) assert.ok(phrases[type], type);
});
