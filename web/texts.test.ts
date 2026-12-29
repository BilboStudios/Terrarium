import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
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
  assert.equal(describe(item, 'es'), 'Nace el 9, hijo de la 2 y del 1');
  assert.equal(describe(item, 'en'), 'No. 9 is born, son of no. 2 and no. 1');
  assert.equal(describe({ ...item, type: 'nuevo' }, 'es'), null);
});
