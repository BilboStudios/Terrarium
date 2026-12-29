import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { checkDirectory, findViolations, SIM_BANS, WEB_BANS } from './boundaries.ts';

test('sim/ cumple sus normas', () => {
  assert.deepEqual(checkDirectory(join(import.meta.dirname, '../sim'), SIM_BANS), []);
});

test('web/ no contiene ni importa reglas del mundo', () => {
  assert.deepEqual(checkDirectory(join(import.meta.dirname, '../web'), WEB_BANS), []);
  assert.equal(findViolations("import { advance } from '../sim/world.ts';", WEB_BANS).length, 1);
});

test('detecta azar, fechas e imports que no son de la simulación', () => {
  for (const source of [
    'const x = Math.random();',
    'const t = Date.now();',
    'const d = new Date();',
    "import { readFileSync } from 'node:fs';",
    "import 'left-pad';",
    "const m = await import('left-pad');",
    "import { draw } from '../web/draw.ts';",
  ]) {
    assert.equal(findViolations(source, SIM_BANS).length, 1, source);
  }
});

test('permite imports entre archivos de la simulación', () => {
  assert.deepEqual(findViolations("import { step } from './clock.ts';\nimport { a } from '../map/a.ts';", SIM_BANS), []);
});
