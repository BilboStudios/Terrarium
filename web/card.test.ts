import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cardLines } from './card.ts';
import { lifeAt, type PersonFile } from './person.ts';

const YEAR = 100;
const person: PersonFile = {
  version: 1,
  id: 4,
  sex: 'female',
  bornAt: -30 * YEAR,
  mother: null,
  father: null,
  traits: { sociability: 90, generosity: 50, courage: 50, temper: 10 },
  events: [{ step: 500, type: 'death', cause: 'old-age', people: [{ id: 4, sex: 'female' }] }],
};
const lines = (step: number, activity: string | null, reasons = {}, language: 'es' | 'en' = 'es') => {
  const life = lifeAt(person, step);
  assert.ok(life);
  return cardLines(person, life, { activity, other: 7, reasons }, { id: 7, sex: 'male' }, step, YEAR, language);
};

test('explica qué hace y por qué', () => {
  assert.deepEqual(lines(0, 'share-food', { affinity: 40, generosity: 50, hunger: 80 }), {
    name: 'La 4',
    number: null,
    age: '30 años',
    character: 'Sociable, tranquila',
    doing: 'Lleva comida al {7|7}.',
    why: 'Le importa y pasa hambre.',
  });
  assert.equal(lines(0, 'seek-company').doing, 'Busca la compañía del {7|7}.');
  assert.equal(lines(0, 'search-food', { hunger: 95 }).why, 'Tiene muchísima hambre.');
  assert.equal(lines(0, 'share-food', {}, 'en').doing, 'Taking food to {7|no. 7}.');
  assert.deepEqual([lines(0, null).doing, lines(0, null).why], ['Está sin hacer nada.', null]);
});

test('de los muertos cuenta cómo acabaron, no qué hacen', () => {
  const { age, doing, why } = lines(900, 'eat');
  assert.deepEqual([age, doing, why], ['Muerta a los 35 años, de vejez', null, null]);
});

test('con mote, el número pasa a segundo plano', () => {
  const nickname = { merit: 'gifts', variant: 0, since: 10 };
  const card = (step: number) => {
    const named = { ...person, nickname };
    const life = lifeAt(named, step);
    assert.ok(life);
    return cardLines(named, life, null, null, step, YEAR, 'es');
  };
  assert.deepEqual([card(9).name, card(9).number], ['La 4', null]);
  assert.deepEqual([card(10).name, card(10).number], ['Manos Llenas', 'La 4']);
});
