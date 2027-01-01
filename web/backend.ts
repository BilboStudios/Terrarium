// El servicio que guarda las cuentas. La clave es la pública: solo permite lo que dejan las normas de supabase/migrations.

export interface Backend {
  url: string;
  publishableKey: string;
  googleClientId: string;
}

/** Null mientras no haya servicio: entonces la web no ofrece mandar personajes. */
export const BACKEND: Backend | null = null;

/** Llama a una función de la base de datos. Sin sesión, como cualquiera que pase por la web. */
export async function callBackend(backend: Backend, name: string, args: object, token?: string): Promise<unknown> {
  const response = await fetch(`${backend.url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: backendHeaders(backend, token),
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(20_000),
  });
  return readAnswer(response);
}

export const backendHeaders = ({ publishableKey }: Backend, token?: string): Record<string, string> => ({
  apikey: publishableKey,
  'content-type': 'application/json',
  ...(token !== undefined && { authorization: `Bearer ${token}` }),
});

export class BackendError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function readAnswer(response: Response): Promise<unknown> {
  const text = await response.text();
  if (response.ok) return text ? JSON.parse(text) : null;
  let message = '';
  try {
    message = String((JSON.parse(text) as { message?: unknown }).message ?? '');
  } catch {
    // No todos los errores vienen en JSON.
  }
  throw new BackendError(response.status, message || `Error ${response.status}`);
}
