import type { World } from './world.ts';

/** Tipos de suceso. Cada regla que registre algo nuevo añade aquí el suyo. */
export type EventType =
  /** El grupo inicial llega al mundo. */
  | 'arrival'
  /** Se enciende la primera hoguera de este mundo. */
  | 'first-fire'
  /** Una pareja termina su choza. El primero es quien puso la última rama. */
  | 'hut'
  /** El segundo le pone un mote al primero. Su causa es lo último que hizo para ganárselo. */
  | 'nickname'
  /** Llega gente de fuera. */
  | 'strangers'
  /** El primero caza un ciervo, del que también comen los demás. */
  | 'hunt'
  /** Alguien lleva tanto sin comer que su vida corre peligro. */
  | 'starving'
  /** Alguien muere. Su causa es el suceso que lo mató. */
  | 'death'
  /** El cuerpo de alguien ya no aguanta más. */
  | 'old-age'
  /** Se forma o se rompe una pareja. */
  | 'couple'
  | 'separation'
  | 'pregnancy'
  /** Nace el primero, hijo de la segunda y del tercero. */
  | 'birth'
  /** El primero echa al segundo de un arbusto en el que no hay comida para los dos. */
  | 'dispute'
  /** El primero da comida al segundo. */
  | 'shared-food'
  /** El primero empieza a considerar amigo o enemigo al segundo, o deja de hacerlo. */
  | 'friendship'
  | 'enmity'
  | 'falling-out'
  | 'reconciliation';

export interface WorldEvent {
  id: number;
  step: number;
  type: EventType;
  /** Números de los participantes; el primero es el protagonista. */
  people: number[];
  /** Suceso que lo provocó, o null si no viene de ninguno. */
  cause: number | null;
  /** De 0 (rutina) a 100 (histórico). Decide qué sale en el periódico. */
  interest: number;
}

export type NewEvent = Omit<WorldEvent, 'id' | 'step'>;

/** Apunta un suceso en el momento actual y devuelve su número. */
export function recordEvent(world: World, event: NewEvent): number {
  if (!(event.interest >= 0 && event.interest <= 100)) throw new RangeError('El interés va de 0 a 100');
  if (event.cause !== null) findEvent(world, event.cause);
  const id = world.events.length + 1;
  world.events.push({ id, step: world.step, ...event });
  return id;
}

/** Los sucesos nunca se borran, así que el número de cada uno es su posición más uno. */
export function findEvent(world: World, id: number): WorldEvent {
  const event = world.events[id - 1];
  if (!event) throw new RangeError(`No existe el suceso ${id}`);
  return event;
}

/** Un suceso y todo lo que llevó a él, desde el propio suceso hasta el origen. */
export function causeChain(world: World, id: number): WorldEvent[] {
  const chain = [findEvent(world, id)];
  // Una causa siempre es anterior a su efecto, así que no puede haber círculos.
  for (let cause = chain[0]?.cause ?? null; cause !== null; ) {
    const event = findEvent(world, cause);
    chain.push(event);
    cause = event.cause;
  }
  return chain;
}
