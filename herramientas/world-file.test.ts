import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { DEFAULT_CONFIG } from '../sim/config.ts';
import { advance, createWorld } from '../sim/world.ts';
import { loadWorldFile, saveWorldFile } from './world-file.ts';

test('guarda y carga el mundo desde un archivo', (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'mundo-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, 'mundo.json');
  const world = createWorld(5, DEFAULT_CONFIG);
  saveWorldFile(path, world);
  advance(world, DEFAULT_CONFIG, 10);
  saveWorldFile(path, world);
  assert.deepEqual(loadWorldFile(path), world);
  assert.deepEqual(readdirSync(directory), ['mundo.json']);
});
