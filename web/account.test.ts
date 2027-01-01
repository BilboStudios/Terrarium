import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import { Account } from './account.ts';
import { guestState } from './guests.ts';

const backend = { url: 'https://example.test', publishableKey: 'publica', googleClientId: 'g' };

function setup(t: TestContext, answers: Record<string, () => [status: number, body: unknown]>, saved?: object) {
  const calls: Array<{ path: string; body: unknown; token: string | undefined }> = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit = {}) => {
    const path = url.slice(backend.url.length);
    const headers = init.headers as Record<string, string>;
    calls.push({ path, body: init.body ? JSON.parse(String(init.body)) : null, token: headers['authorization'] });
    const [status, body] = answers[path]?.() ?? [404, {}];
    return new Response(body === null ? null : JSON.stringify(body), { status });
  });
  const data = new Map(saved ? [['account', JSON.stringify(saved)]] : []);
  const store = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value), removeItem: (key: string) => void data.delete(key) };
  return { account: new Account(backend, store), calls, data };
}

const session = (n: number) => [200, { access_token: `a${n}`, refresh_token: `r${n}`, expires_in: 3600 }] as [number, unknown];
const ROWS = '/rest/v1/guests?select=id,sex,skin,hair,clothes';
const RENEW = '/auth/v1/token?grant_type=refresh_token';

test('entra con Google, recuerda la sesión y manda el personaje', async (t) => {
  const { account, calls, data } = setup(t, {
    '/auth/v1/token?grant_type=id_token': () => session(1),
    '/rest/v1/rpc/send_guest': () => [200, 'x'],
  });
  assert.equal(account.signedIn, false);
  await account.signIn('token', 'nonce');
  assert.deepEqual(calls[0]?.body, { provider: 'google', id_token: 'token', nonce: 'nonce' });
  assert.ok(account.signedIn && data.has('account'));
  const traits = { sociability: 1, generosity: 2, courage: 3, temper: 4 };
  await account.send({ sex: 'male', traits, look: { skin: 1, hair: 2, clothes: 3 } });
  assert.deepEqual(calls[1], { path: '/rest/v1/rpc/send_guest', token: 'Bearer a1', body: { sex: 'male', ...traits, skin: 1, hair: 2, clothes: 3 } });
});

test('renueva la sesión una sola vez aunque se pidan dos cosas a la vez', async (t) => {
  const { account, calls } = setup(t, { [RENEW]: () => session(2), [ROWS]: () => [200, []] }, { access: 'a1', refresh: 'r1', expiresAt: 0 });
  assert.deepEqual(await Promise.all([account.guest(), account.guest()]), [null, null]);
  assert.deepEqual(calls.map(({ path }) => path), [RENEW, ROWS, ROWS]);
  assert.equal(calls[2]?.token, 'Bearer a2');
});

test('olvida la sesión si ya no vale, pero no por un corte', async (t) => {
  const saved = { access: 'a1', refresh: 'r1', expiresAt: 0 };
  const expired = setup(t, { [RENEW]: () => [400, { message: 'no' }] }, saved);
  await assert.rejects(expired.account.guest());
  assert.equal(expired.account.signedIn, false);
  const broken = setup(t, { [RENEW]: () => [503, {}] }, saved);
  await assert.rejects(broken.account.guest());
  assert.equal(broken.account.signedIn, true);
});

test('borrar la cuenta cierra la sesión', async (t) => {
  const { account, data } = setup(t, { '/rest/v1/rpc/delete_account': () => [204, null] }, { access: 'a', refresh: 'r', expiresAt: Date.now() + 1e6 });
  await account.delete();
  assert.equal(account.signedIn || data.has('account'), false);
});

test('cuenta cómo va el personaje sin adelantar lo que aún no se ha visto', () => {
  const file = { version: 1, waiting: ['a', 'b'], arrived: { c: { person: 9, arrivesAt: 100, diesAt: 200 } } } as const;
  const state = (id: string, now: number) => guestState({ ...file, waiting: [...file.waiting] }, id, now);
  assert.deepEqual(state('b', 0), { kind: 'waiting', ahead: 1 });
  assert.deepEqual(state('z', 0), { kind: 'sent' });
  assert.deepEqual([99, 100, 199, 200].map((now) => state('c', now).kind), ['coming', 'alive', 'alive', 'dead']);
});
