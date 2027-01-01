// Qué ha sido de los personajes que manda la gente. Se publica con la web y solo lleva identificadores al azar.

export const GUESTS_VERSION = 1;
export const GUESTS_FILE = 'guests.json';

export interface GuestsFile {
  version: typeof GUESTS_VERSION;
  /** Los que esperan, por orden. */
  waiting: string[];
  /** Los que ya tienen número. Pueden llegar o morir en un momento que aún no se puede enseñar. En milisegundos reales. */
  arrived: Record<string, { person: number; arrivesAt: number; diesAt: number | null }>;
}

export type GuestState =
  /** Recién pedido: todavía no lo sabe el mundo. */
  | { kind: 'sent' }
  /** Cuántos tiene delante. */
  | { kind: 'waiting'; ahead: number }
  | { kind: 'coming'; arrivesAt: number }
  | { kind: 'alive' | 'dead'; person: number };

export function parseGuests(data: unknown): GuestsFile {
  const file = data as GuestsFile;
  if (file?.version !== GUESTS_VERSION) throw new Error('No se puede leer la lista de personajes');
  return file;
}

export function guestState({ waiting, arrived }: GuestsFile, id: string, now: number): GuestState {
  const known = arrived[id];
  if (known) {
    if (known.arrivesAt > now) return { kind: 'coming', arrivesAt: known.arrivesAt };
    return { kind: known.diesAt !== null && known.diesAt <= now ? 'dead' : 'alive', person: known.person };
  }
  const ahead = waiting.indexOf(id);
  return ahead < 0 ? { kind: 'sent' } : { kind: 'waiting', ahead };
}
