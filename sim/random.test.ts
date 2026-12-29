import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRandom, nextUint32, randomChance, randomFloat, randomInt, randomPick, type RandomState } from './random.ts';

const take = (state: RandomState, count: number) => Array.from({ length: count }, () => nextUint32(state));

test('la misma semilla da la misma secuencia, y otra semilla da otra', () => {
  assert.deepEqual(take(createRandom(7), 1000), take(createRandom(7), 1000));
  assert.notDeepEqual(take(createRandom(7), 10), take(createRandom(8), 10));
  assert.notDeepEqual(take(createRandom(7), 10), take(createRandom(7 + 2 ** 32), 10));
});

test('la secuencia no cambia entre versiones del código', () => {
  // Si esto falla, los mundos guardados dejarían de repetirse igual.
  assert.deepEqual(take(createRandom(1), 3), [573063952, 3268221502, 703077755]);
});

test('se puede guardar a mitad y continuar', () => {
  const whole = createRandom(42);
  const expected = take(whole, 200);
  const state = createRandom(42);
  const first = take(state, 100);
  const restored = JSON.parse(JSON.stringify(state)) as RandomState;
  assert.deepEqual([...first, ...take(restored, 100)], expected);
});

test('los valores están en su rango y bien repartidos', () => {
  const state = createRandom(3);
  const counts = [0, 0, 0, 0, 0, 0];
  let sum = 0;
  let hits = 0;
  for (let i = 0; i < 60_000; i++) {
    const roll = randomInt(state, 1, 6);
    counts[roll - 1] = (counts[roll - 1] ?? 0) + 1;
    sum += randomFloat(state);
    if (randomChance(state, 0.25)) hits++;
  }
  for (const count of counts) assert.ok(Math.abs(count - 10_000) < 500, `${counts}`);
  assert.ok(Math.abs(sum / 60_000 - 0.5) < 0.01);
  assert.ok(Math.abs(hits / 60_000 - 0.25) < 0.01);
});

test('elige elementos y rechaza entradas imposibles', () => {
  const state = createRandom(5);
  assert.ok(['a', 'b'].includes(randomPick(state, ['a', 'b'])));
  assert.throws(() => randomPick(state, []), RangeError);
  assert.throws(() => createRandom(-1), RangeError);
  assert.throws(() => createRandom(1.5), RangeError);
});
