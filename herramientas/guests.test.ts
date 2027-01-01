import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fetchGuests, parseRequest } from './guests.ts';

const row = (n: number) => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  sex: 'female',
  sociability: 0,
  generosity: 25,
  courage: 50,
  temper: 100,
  skin: 3,
  hair: 4,
  clothes: 5,
});

test('pide la lista entera, aunque venga en varias páginas', async (t) => {
  const rows = Array.from({ length: 501 }, (_, i) => row(i));
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    assert.equal(url, 'https://example.test/rest/v1/rpc/world_guests');
    const start = JSON.parse(String(init.body)).after_position as number;
    return new Response(JSON.stringify(rows.slice(start, start + 500)));
  });
  const guests = await fetchGuests({ url: 'https://example.test', publishableKey: 'k', googleClientId: 'g' });
  assert.deepEqual(guests.map(({ id }) => id), rows.map(({ id }) => id));
  assert.deepEqual(guests[0]?.look, { skin: 3, hair: 4, clothes: 5 });
});

test('no deja entrar en el mundo nada fuera de lo previsto', () => {
  const good = row(1);
  assert.equal(parseRequest(good).sex, 'female');
  for (const bad of [null, { ...good, id: 'x' }, { ...good, sex: 'otro' }, { ...good, temper: 101 }, { ...good, courage: 1.5 }, { ...good, hair: 5 }, { ...good, skin: '1' }]) {
    assert.throws(() => parseRequest(bad));
  }
});

test('los colores que admite la base de datos son los que sabe dibujar la web', () => {
  const sprites = readFileSync(join(import.meta.dirname, '../web/sprites.ts'), 'utf8');
  const migrations = join(import.meta.dirname, '../supabase/migrations');
  const sql = readdirSync(migrations).map((file) => readFileSync(join(migrations, file), 'utf8')).join('\n');
  const count = (name: string) => /export const NAME = (\[.*?\]) as const;/s.source.replace('NAME', name);
  for (const [name, column] of [['SKINS', 'skin'], ['HAIRS', 'hair'], ['CLOTHES', 'clothes']] as const) {
    const list = new RegExp(count(name), 's').exec(sprites)?.[1] ?? '[]';
    const colors = (JSON.parse(list.replaceAll("'", '"').replace(/,\s*\]$/, ']')) as unknown[]).length;
    assert.match(sql, new RegExp(`${column} between 0 and ${colors - 1}\\)`));
  }
});
