import { execFile } from 'node:child_process';

export interface Issue {
  number: number;
  title: string;
  body: string | null;
  state: string;
  labels: Array<{ name: string }>;
  assignees: Array<{ login: string }>;
  pull_request?: unknown;
}

export interface Comment {
  id: number;
  body: string | null;
  created_at: string;
  issue_url: string;
  user: { login: string; type: string } | null;
}

export interface PullRequest {
  draft: boolean;
  updated_at: string;
  user: { login: string } | null;
  head: { ref: string };
}

export interface Api {
  get<T>(path: string): Promise<T>;
  /** Recorre todas las páginas de una lista. */
  list<T>(path: string): Promise<T[]>;
  send<T>(method: 'POST' | 'DELETE', path: string, body: unknown): Promise<T>;
}

export class ApiError extends Error {}

/** Ejecuta un programa sin pasar por la terminal: los argumentos nunca se interpretan como órdenes. */
export function run(program: string, args: string[], input?: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = execFile(program, args, { maxBuffer: 64 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) reject(new Error(stderr.trim() || error.message));
      else resolve(stdout);
    });
    // Si el programa acaba sin leer la entrada, lo que cuenta es su código de salida.
    child.stdin?.on('error', () => {});
    child.stdin?.end(input);
  });
}

const PAGE_SIZE = 100;

/** Cliente de GitHub que usa la sesión de `gh`. */
export function ghApi(): Api {
  async function call<T>(args: string[], input?: string): Promise<T> {
    let output: string;
    try {
      output = await run('gh', ['api', ...args], input);
    } catch (error) {
      throw new ApiError((error as Error).message);
    }
    return (output.trim() ? JSON.parse(output) : null) as T;
  }
  return {
    get: (path) => call([path]),
    async list<T>(path: string) {
      const items: T[] = [];
      const separator = path.includes('?') ? '&' : '?';
      for (let page = 1; ; page++) {
        const batch = await call<T[]>([`${path}${separator}per_page=${PAGE_SIZE}&page=${page}`]);
        items.push(...batch);
        if (batch.length < PAGE_SIZE) return items;
      }
    },
    send: (method, path, body) => call(['-X', method, path, '--input', '-'], JSON.stringify(body)),
  };
}

/** Como `get`, pero devuelve null si no existe. */
export async function getOrNull<T>(api: Api, path: string): Promise<T | null> {
  try {
    return await api.get<T>(path);
  } catch (error) {
    if (error instanceof ApiError && /HTTP 40[49]/.test(error.message)) return null;
    throw error;
  }
}
