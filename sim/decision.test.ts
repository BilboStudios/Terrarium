import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Action } from './actions/action.ts';
import { ACTIONS } from './actions/index.ts';
import { STEPS_PER_DAY } from './clock.ts';
import { DEFAULT_CONFIG } from './config.ts';
import { decide } from './decision.ts';
import type { Person } from './person.ts';
import { advance, createWorld } from './world.ts';

const fake = (name: string, score: number | null, reasons = {}): Action => ({
  name,
  evaluate: () => (score === null ? null : { score, reasons }),
  start() {},
  step: () => true,
});

function setup() {
  const world = createWorld(2, DEFAULT_CONFIG);
  return { world, person: world.people[0] as Person };
}

test('se añade una acción nueva sin tocar las demás y se sabe por qué se eligió', () => {
  const { world, person } = setup();
  decide(person, world, DEFAULT_CONFIG, [...ACTIONS, fake('dance', 500, { music: 90 })]);
  assert.equal(person.activity, 'dance');
  assert.equal(person.decision?.chosen, 'dance');
  assert.equal(person.decision?.step, world.step);
  assert.deepEqual(person.decision?.options[0], { action: 'dance', score: 500, reasons: { music: 90 } });
  assert.deepEqual(new Set(person.decision?.options.map(({ action }) => action)), new Set(['rest', 'seek-company', 'sleep', 'stroll', 'dance']));
});

test('elige entre las mejores con azar, según su puntuación', () => {
  const { world, person } = setup();
  const actions = [fake('best', 100), fake('close', 80), fake('poor', 40), fake('impossible', null), fake('useless', 0)];
  const counts: Record<string, number> = {};
  for (let i = 0; i < 5000; i++) {
    decide(person, world, DEFAULT_CONFIG, actions);
    const chosen = person.activity ?? '';
    counts[chosen] = (counts[chosen] ?? 0) + 1;
  }
  assert.deepEqual(Object.keys(counts).sort(), ['best', 'close']);
  assert.ok(Math.abs((counts['best'] ?? 0) / 5000 - 100 / 180) < 0.03, JSON.stringify(counts));
  assert.deepEqual(person.decision?.options.map(({ action }) => action), ['best', 'close', 'poor']);
});

test('los valientes pasean más', () => {
  const { world, person } = setup();
  const strolls = (courage: number) => {
    person.traits.courage = courage;
    person.hunger = 0;
    person.tiredness = 0;
    let count = 0;
    for (let i = 0; i < 1000; i++) {
      decide(person, world, DEFAULT_CONFIG, ACTIONS);
      if (person.activity === 'stroll') count++;
    }
    return count;
  };
  assert.ok(strolls(90) > strolls(20) + 100);
});

test('nadie se queda sin nada que hacer', () => {
  const { world } = setup();
  for (let step = 0; step < 2 * STEPS_PER_DAY; step++) {
    advance(world, DEFAULT_CONFIG, 1);
    assert.ok(world.people.every((person) => person.activity !== null && person.decision !== null));
  }
});

test('si una acción desaparece del código, quien la hacía decide otra cosa', () => {
  const { world, person } = setup();
  person.activity = 'gone';
  advance(world, DEFAULT_CONFIG, 1);
  assert.ok(ACTIONS.some(({ name }) => name === person.activity));
});
