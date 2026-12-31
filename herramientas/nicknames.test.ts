import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_CONFIG } from '../sim/config.ts';
import { MERITS } from '../sim/nicknames.ts';
import { MERIT_REASONS, NICKNAMES } from '../web/names.ts';

/** De estos solo puede haber uno en cada mundo. */
const UNIQUE = new Set(['fire', 'roof', 'firstborn']);

test('hay motes y un porqué para cada motivo en los dos idiomas, y ninguno se repite', () => {
  for (const language of ['es', 'en'] as const) {
    assert.deepEqual(Object.keys(NICKNAMES[language]), [...MERITS]);
    assert.deepEqual(Object.keys(MERIT_REASONS[language]), [...MERITS]);
    for (const merit of MERITS) {
      assert.equal(NICKNAMES[language][merit]?.length, UNIQUE.has(merit) ? 1 : DEFAULT_CONFIG.nicknames.variants, merit);
    }
    const all = Object.values(NICKNAMES[language]).flat(2);
    assert.equal(new Set(all).size, all.length);
  }
});
