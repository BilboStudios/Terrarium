import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { plain, splitNames } from './names.ts';
import { describe, PHRASES } from './news.ts';
import { chooseLanguage, TEXTS } from './texts.ts';

const html = readFileSync(join(import.meta.dirname, 'index.html'), 'utf8');

test('abre en el idioma guardado, si no en el del navegador y si no en inglés', () => {
  assert.equal(chooseLanguage('en', ['es-ES']), 'en');
  assert.equal(chooseLanguage(null, ['fr', 'es-MX', 'en']), 'es');
  assert.equal(chooseLanguage('xx', ['de']), 'en');
});

test('cada texto de la página está en todos los idiomas y coincide con el HTML', () => {
  const texts = [...html.matchAll(/data-text="(\w+)"[^>]*>([^<]*)</g), ...html.matchAll(/data-label="(\w+)" aria-label="([^"]*)"/g)];
  assert.ok(texts.length >= 9);
  for (const [, key = '', text] of texts) {
    assert.equal(TEXTS.es[key as 'live'], text);
    assert.equal(typeof TEXTS.en[key as 'live'], 'string', key);
  }
  assert.equal(/aria-label="/g[Symbol.match](html)?.length, /data-label="/g[Symbol.match](html)?.length, 'hay etiquetas sin traducir');
});

test('los sucesos se cuentan en los dos idiomas', () => {
  assert.deepEqual(Object.keys(PHRASES.en), Object.keys(PHRASES.es));
  const birth = {
    step: 0,
    type: 'birth',
    cause: null,
    people: [{ id: 9, sex: 'male' }, { id: 2, sex: 'female' }, { id: 1, sex: 'male' }],
  } as const;
  const item = { ...birth, people: [...birth.people] };
  assert.equal(plain(describe(item, 'es', 0) ?? ''), 'Nace el 9, hijo de la 2 y del 1');
  assert.equal(plain(describe(item, 'en', 0) ?? ''), 'No. 9 is born, son of no. 2 and no. 1');
  const strangers = (count: number, language: 'es' | 'en') => plain(describe({ ...item, type: 'strangers', people: item.people.slice(0, count) }, language, 0) ?? '');
  assert.equal(strangers(3, 'es'), 'Llegan tres forasteros: el 9, la 2 y el 1');
  assert.equal(strangers(1, 'es'), 'Llega un forastero: el 9');
  assert.equal(strangers(2, 'en'), 'Two strangers arrive: no. 9 and no. 2');
  const hunt = (count: number, language: 'es' | 'en') => plain(describe({ ...item, type: 'hunt', people: item.people.slice(0, count) }, language, 0) ?? '');
  assert.equal(hunt(1, 'es'), 'El 9 caza un ciervo');
  assert.equal(hunt(2, 'es'), 'El 9 caza un ciervo y lo comparte con la 2');
  assert.equal(hunt(3, 'en'), 'No. 9 hunts a deer and 3 people eat');
  assert.equal(describe({ ...item, type: 'nuevo' }, 'es', 0), null);
});

test('el mote sustituye al número desde que se lo ponen, y sigue llevando a su ficha', () => {
  const people = [
    { id: 9, sex: 'male', nickname: { merit: 'fire', variant: 0, since: 100 } },
    { id: 2, sex: 'female', nickname: { merit: 'gifts', variant: 1, since: 300 } },
  ] as const;
  const item = { step: 50, type: 'separation', cause: null, people: [...people] };
  const says = (now: number, language: 'es' | 'en') => plain(describe(item, language, now) ?? '');
  assert.equal(says(99, 'es'), 'El 9 deja a la 2');
  assert.equal(says(100, 'es'), 'El del Fuego deja a la 2');
  assert.equal(says(300, 'es'), 'El del Fuego deja a Migas');
  assert.equal(says(300, 'en'), 'First Spark leaves Crumbs');
  assert.deepEqual(splitNames(describe(item, 'es', 300) ?? ''), [
    { text: 'El del Fuego', id: 9 },
    { text: ' deja a ', id: null },
    { text: 'Migas', id: 2 },
  ]);
  const birth = { ...item, type: 'birth', people: [{ id: 5, sex: 'female' }, people[1], people[0]] } as const;
  assert.equal(plain(describe({ ...birth, people: [...birth.people] }, 'es', 400) ?? ''), 'Nace la 5, hija de Migas y del del Fuego');
  const naming = { step: 100, type: 'nickname', cause: null, people: [...people] };
  assert.equal(plain(describe(naming, 'es', 400) ?? ''), 'Migas le pone mote al 9: «el del Fuego», por encender la primera hoguera');
});
