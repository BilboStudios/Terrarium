import type { GuestRequest } from '../sim/guests.ts';
import type { World } from '../sim/world.ts';
import { type Backend, callBackend } from '../web/backend.ts';
import { GUESTS_VERSION, type GuestsFile } from '../web/guests.ts';
import type { Site } from '../web/site.ts';

const PAGE = 500;

/** Todos los personajes pedidos, por orden. */
export async function fetchGuests(backend: Backend): Promise<GuestRequest[]> {
  const requests: GuestRequest[] = [];
  for (;;) {
    const page = await callBackend(backend, 'world_guests', { after_position: requests.length });
    if (!Array.isArray(page)) throw new Error('La lista de personajes no se entiende');
    requests.push(...page.map(parseRequest));
    if (page.length < PAGE) return requests;
  }
}

/** Lo que viene de fuera se comprueba entero antes de que entre en el mundo. */
export function parseRequest(row: unknown): GuestRequest {
  const data = (row ?? {}) as Record<string, unknown>;
  const { id, sex } = data;
  const number = (key: string, max: number) => {
    const value = data[key];
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > max) throw new Error(`Personaje con ${key} no válido`);
    return value;
  };
  if (typeof id !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) throw new Error('Personaje sin identificador');
  if (sex !== 'female' && sex !== 'male') throw new Error('Personaje con sexo no válido');
  return {
    id,
    sex,
    traits: {
      sociability: number('sociability', 100),
      generosity: number('generosity', 100),
      courage: number('courage', 100),
      temper: number('temper', 100),
    },
    look: { skin: number('skin', 3), hair: number('hair', 4), clothes: number('clothes', 5) },
  };
}

/** Qué ha sido de cada uno, en momentos reales. */
export function guestsFile(world: World, { epoch, msPerStep }: NonNullable<Site['live']>): GuestsFile {
  const when = (step: number) => Math.round(epoch + step * msPerStep);
  const arrivals = new Map(world.events.flatMap(({ type, step, people }) => (type === 'strangers' ? people.map((id) => [id, step] as const) : [])));
  const deaths = new Map(world.dead.map(({ id, diedAt }) => [id, diedAt]));
  const file: GuestsFile = { version: GUESTS_VERSION, waiting: [], arrived: {} };
  for (const { id, person, withdrawnAt } of world.guests) {
    if (person === null) {
      if (withdrawnAt === null) file.waiting.push(id);
      continue;
    }
    const death = deaths.get(person);
    file.arrived[id] = { person, arrivesAt: when(arrivals.get(person) ?? 0), diesAt: death === undefined ? null : when(death) };
  }
  return file;
}
