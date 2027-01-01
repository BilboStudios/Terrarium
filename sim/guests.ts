import type { Look, Person, Traits } from './person.ts';
import type { World } from './world.ts';

/** Un habitante que pide alguien desde fuera. Solo se eligen su aspecto y su carácter: al llegar es uno más. */
export interface GuestRequest {
  /** Identificador al azar. No dice nada de quién lo pidió. */
  id: string;
  sex: Person['sex'];
  traits: Traits;
  look: Look;
}

export interface Guest extends GuestRequest {
  /** No llega antes de este paso. */
  notBefore: number;
  /** Desde este paso ya no llega, porque quien lo pidió lo ha retirado. */
  withdrawnAt: number | null;
  /** Número de habitante desde que llega. Null mientras espera. */
  person: number | null;
}

/**
 * Pone en la cola a los nuevos, por orden, y retira a los que esperaban y ya no se piden.
 * Nada de eso se nota hasta el paso `from`, para no cambiar lo que ya se ha enseñado.
 */
export function updateGuests(world: World, requests: readonly GuestRequest[], from: number): void {
  const wanted = new Set(requests.map(({ id }) => id));
  world.guests = world.guests.filter(({ person, withdrawnAt }) => person !== null || withdrawnAt === null || withdrawnAt > world.step);
  const known = new Set<string>();
  for (const guest of world.guests) {
    known.add(guest.id);
    if (wanted.has(guest.id)) guest.withdrawnAt = null;
    else if (guest.person === null) guest.withdrawnAt ??= from;
  }
  for (const { id, sex, traits, look } of requests) {
    if (known.has(id)) continue;
    known.add(id);
    world.guests.push({ id, sex, traits: { ...traits }, look: { ...look }, notBefore: from, withdrawnAt: null, person: null });
  }
}
