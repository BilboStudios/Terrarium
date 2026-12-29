// Único azar permitido en la simulación (algoritmo sfc32).
// El estado son cuatro enteros: se guarda con el mundo y continúa donde estaba.

export type RandomState = [number, number, number, number];

const WARM_UP = 12;

export function createRandom(seed: number): RandomState {
  if (!Number.isSafeInteger(seed) || seed < 0) throw new RangeError('La semilla debe ser un entero positivo o cero');
  const state: RandomState = [seed >>> 0, Math.floor(seed / 2 ** 32), 0x9e3779b9, 1];
  for (let i = 0; i < WARM_UP; i++) nextUint32(state);
  return state;
}

/** Entero entre 0 y 2^32 - 1. Avanza el estado. */
export function nextUint32(state: RandomState): number {
  const [a, b, c, counter] = state;
  const result = (a + b + counter) >>> 0;
  state[0] = (b ^ (b >>> 9)) >>> 0;
  state[1] = (c + (c << 3)) >>> 0;
  state[2] = (((c << 21) | (c >>> 11)) + result) >>> 0;
  state[3] = (counter + 1) >>> 0;
  return result;
}

/** Número entre 0 (incluido) y 1 (excluido). */
export function randomFloat(state: RandomState): number {
  return nextUint32(state) / 2 ** 32;
}

/** Entero entre `min` y `max`, ambos incluidos. */
export function randomInt(state: RandomState, min: number, max: number): number {
  return min + Math.floor(randomFloat(state) * (max - min + 1));
}

/** Verdadero con la probabilidad indicada, de 0 a 1. */
export function randomChance(state: RandomState, probability: number): boolean {
  return randomFloat(state) < probability;
}

export function randomPick<T>(state: RandomState, items: readonly T[]): T {
  if (items.length === 0) throw new RangeError('No se puede elegir de una lista vacía');
  return items[randomInt(state, 0, items.length - 1)] as T;
}
