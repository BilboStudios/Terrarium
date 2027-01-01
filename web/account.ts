// La cuenta de quien mira: entrar con Google, mandar su personaje y borrarla. Sin más dependencias que el navegador.
import { type Backend, BackendError, backendHeaders, callBackend, readAnswer } from './backend.ts';
import type { Look } from './person.ts';

const STORAGE_KEY = 'account';
/** Se renueva un poco antes de que caduque. */
const MARGIN_MS = 60_000;

export type Traits = Record<'sociability' | 'generosity' | 'courage' | 'temper', number>;

export interface NewGuest {
  sex: 'female' | 'male';
  traits: Traits;
  look: Look;
}

export interface OwnGuest {
  id: string;
  sex: 'female' | 'male';
  look: Look;
}

interface Session {
  access: string;
  refresh: string;
  expiresAt: number;
}

export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export class Account {
  readonly #backend: Backend;
  readonly #store: Store;
  #session: Session | null;
  #renewing: Promise<string> | null = null;

  constructor(backend: Backend, store: Store) {
    this.#backend = backend;
    this.#store = store;
    this.#session = this.#saved();
  }

  get signedIn(): boolean {
    return this.#session !== null;
  }

  async signIn(idToken: string, nonce: string): Promise<void> {
    this.#remember(await this.#askToken('id_token', { provider: 'google', id_token: idToken, nonce }));
  }

  /** Cierra la sesión aquí aunque el servicio no conteste. */
  async signOut(): Promise<void> {
    const token = this.#session?.access;
    this.#remember(null);
    if (token === undefined) return;
    await fetch(`${this.#backend.url}/auth/v1/logout?scope=local`, { method: 'POST', headers: backendHeaders(this.#backend, token) }).catch(() => {});
  }

  /** El personaje de esta cuenta, o null si no ha mandado ninguno. */
  async guest(): Promise<OwnGuest | null> {
    const rows = await this.#signed(async (token) =>
      readAnswer(
        await fetch(`${this.#backend.url}/rest/v1/guests?select=id,sex,skin,hair,clothes`, {
          headers: backendHeaders(this.#backend, token),
          signal: AbortSignal.timeout(20_000),
        }),
      ),
    );
    const [row] = rows as Array<{ id: string; sex: OwnGuest['sex'] } & Look>;
    return row ? { id: row.id, sex: row.sex, look: { skin: row.skin, hair: row.hair, clothes: row.clothes } } : null;
  }

  async send({ sex, traits, look }: NewGuest): Promise<void> {
    await this.#signed((token) => callBackend(this.#backend, 'send_guest', { sex, ...traits, ...look }, token));
  }

  async delete(): Promise<void> {
    await this.#signed((token) => callBackend(this.#backend, 'delete_account', {}, token));
    this.#remember(null);
  }

  /** Si el servicio ya no reconoce la sesión, se olvida y hay que volver a entrar. */
  async #signed(call: (token: string) => Promise<unknown>): Promise<unknown> {
    try {
      return await call(await this.#token());
    } catch (error) {
      if (error instanceof BackendError && error.status === 401) this.#remember(null);
      throw error;
    }
  }

  async #token(): Promise<string> {
    const session = this.#session;
    if (!session) throw new BackendError(401, 'not-signed-in');
    if (session.expiresAt - MARGIN_MS > Date.now()) return session.access;
    // Cada permiso de renovación sirve una sola vez: dos peticiones a la vez comparten la misma.
    this.#renewing ??= this.#askToken('refresh_token', { refresh_token: session.refresh })
      .then((renewed) => {
        this.#remember(renewed);
        return renewed.access;
      })
      .catch((error: unknown) => {
        // Caducada o borrada, no un corte de red.
        throw error instanceof BackendError && error.status >= 400 && error.status < 500 && error.status !== 429 ? new BackendError(401, error.message) : error;
      })
      .finally(() => {
        this.#renewing = null;
      });
    return this.#renewing;
  }

  async #askToken(grant: string, body: object): Promise<Session> {
    const response = await fetch(`${this.#backend.url}/auth/v1/token?grant_type=${grant}`, {
      method: 'POST',
      headers: backendHeaders(this.#backend),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    const answer = (await readAnswer(response)) as { access_token: string; refresh_token: string; expires_in: number };
    return { access: answer.access_token, refresh: answer.refresh_token, expiresAt: Date.now() + answer.expires_in * 1000 };
  }

  #remember(session: Session | null): void {
    this.#session = session;
    try {
      if (session) this.#store.setItem(STORAGE_KEY, JSON.stringify(session));
      else this.#store.removeItem(STORAGE_KEY);
    } catch {
      // Sin almacenamiento, la sesión dura lo que dure la página abierta.
    }
  }

  #saved(): Session | null {
    try {
      const saved = JSON.parse(this.#store.getItem(STORAGE_KEY) ?? 'null') as Session | null;
      return typeof saved?.access === 'string' && typeof saved.refresh === 'string' && typeof saved.expiresAt === 'number' ? saved : null;
    } catch {
      return null;
    }
  }
}
