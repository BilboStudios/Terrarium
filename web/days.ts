import { parseRecording, type Recording } from './recording.ts';
import { dayFile, type Site } from './site.ts';

const DAYS_IN_MEMORY = 6;
const RETRY_MS = 15_000;

/** Descarga los días según hacen falta y guarda los últimos usados. */
export class Days {
  readonly #loaded = new Map<number, Recording>();
  readonly #retryAt = new Map<number, number>();

  /** El día si ya está descargado. Si no, lo pide y devuelve null. */
  get(day: number): Recording | null {
    const recording = this.#loaded.get(day);
    if (!recording) {
      if ((this.#retryAt.get(day) ?? 0) <= Date.now()) void this.load(day).catch(() => {});
      return null;
    }
    // El más reciente queda al final, así el primero es el que se olvida.
    this.#loaded.delete(day);
    this.#loaded.set(day, recording);
    return recording;
  }

  async load(day: number): Promise<Recording> {
    this.#retryAt.set(day, Date.now() + RETRY_MS);
    const recording = parseRecording(await fetchJson(dayFile(day), 'Falta un día del mundo'));
    this.#loaded.set(day, recording);
    for (const old of this.#loaded.keys()) {
      if (this.#loaded.size <= DAYS_IN_MEMORY) break;
      this.#loaded.delete(old);
    }
    return recording;
  }
}

/** Día e instante dentro de él. El último instante publicado es el final del último día. */
export function locate(site: Site, step: number): { day: number; time: number } {
  const day = Math.min(Math.floor(step / site.stepsPerDay), site.lastDay);
  return { day, time: step - day * site.stepsPerDay };
}

export async function fetchJson(file: string, error: string): Promise<unknown> {
  const response = await fetch(`./${file}`, { cache: 'no-cache' });
  if (!response.ok) throw new Error(error);
  return response.json();
}
