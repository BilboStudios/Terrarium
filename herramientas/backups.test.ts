import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { type TestContext, test } from 'node:test';
import { type Backup, expired, type Gh, restore, save } from './backups.ts';

const HOUR = 60 * 60 * 1000;
const NOW = Date.parse('2027-02-01T12:30:00Z');

/** Una release de mentira guardada en una carpeta. */
function fakeGh(t: TestContext) {
  const store = mkdtempSync(join(tmpdir(), 'release-'));
  t.after(() => rmSync(store, { recursive: true, force: true }));
  const state = { assets: null as Backup[] | null, clock: NOW, failure: '' };
  const add = (path: string) => {
    copyFileSync(path, join(store, basename(path)));
    state.assets?.push({ name: basename(path), createdAt: new Date(state.clock).toISOString() });
  };
  const gh: Gh = async (args) => {
    if (state.failure) throw new Error(state.failure);
    if (args[0] === 'api') {
      if (!state.assets) throw new Error('gh: Not Found (HTTP 404)');
      return args.includes('--paginate') ? state.assets.map((asset) => JSON.stringify(asset)).join('\n') : '7\n';
    }
    const [, action, , third = ''] = args;
    if (action === 'create') state.assets = [];
    if (action === 'create' || action === 'upload') add(third);
    if (action === 'delete-asset') state.assets = (state.assets ?? []).filter(({ name }) => name !== third);
    if (action === 'download') {
      const name = args[args.indexOf('--pattern') + 1] ?? '';
      copyFileSync(join(store, name), join(args[args.indexOf('--dir') + 1] ?? '', name));
    }
    return '';
  };
  return { gh, state, store };
}

test('lo que se guarda es lo que se recupera, y siempre lo último', async (t) => {
  const { gh, state, store } = fakeGh(t);
  const from = join(store, 'origen');
  const to = join(store, 'destino');
  assert.equal(await restore(gh, 'a/b', to), null, 'la primera vez no hay nada');
  mkdirSync(join(from, 'web'), { recursive: true });
  for (const [i, text] of ['viejo', 'nuevo'].entries()) {
    state.clock = NOW + i * HOUR;
    writeFileSync(join(from, 'world.json'), text);
    writeFileSync(join(from, 'web/day-3.json'), text);
    writeFileSync(join(from, 'web/main.js'), 'no hace falta guardarlo');
    await save(gh, 'a/b', from, state.clock);
  }
  await restore(gh, 'a/b', to);
  assert.equal(readFileSync(join(to, 'world.json'), 'utf8'), 'nuevo');
  assert.deepEqual(readdirSync(join(to, 'web')), ['day-3.json']);
  assert.ok(!existsSync(join(to, state.assets?.[1]?.name ?? '')));
});

test('un fallo de GitHub no se confunde con que no haya mundo', async (t) => {
  const { gh, state, store } = fakeGh(t);
  state.failure = 'gh: Service Unavailable (HTTP 503)';
  await assert.rejects(restore(gh, 'a/b', join(store, 'x')), /503/);
  state.failure = '';
  state.assets = [];
  await assert.rejects(restore(gh, 'a/b', join(store, 'x')), /ninguna copia/);
});

test('quedan dos días de copias, una diaria durante un mes y nunca cero', () => {
  const hourly = Array.from({ length: 24 * 60 }, (_, i) => ({ name: `c${i}`, createdAt: new Date(NOW - i * HOUR).toISOString() }));
  const gone = new Set(expired(hourly, NOW));
  const kept = hourly.filter(({ name }) => !gone.has(name));
  assert.ok(kept.slice(0, 49).every(({ name }, i) => name === `c${i}`));
  const days = kept.map(({ createdAt }) => createdAt.slice(0, 10));
  assert.ok(new Set(days).size >= 30 && kept.length < 49 + 31);
  assert.deepEqual(expired([{ name: 'única', createdAt: '2020-01-01T00:00:00Z' }], NOW), []);
});
