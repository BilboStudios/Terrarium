import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACTIONS } from '../sim/actions/index.ts';
import { CARD_TEXTS } from '../web/card.ts';

test('cada acción tiene su frase y su porqué en los dos idiomas', () => {
  for (const texts of Object.values(CARD_TEXTS)) {
    for (const { name } of ACTIONS) {
      assert.notEqual(texts.doing(name, null), texts.doing(null, null), name);
      assert.ok(texts.why(name, {}, 'female'), name);
    }
  }
});
