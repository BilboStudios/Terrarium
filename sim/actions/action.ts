import type { Config } from '../config.ts';
import type { Person } from '../person.ts';
import type { World } from '../world.ts';

/** Cuánto le apetece una acción a alguien, y qué ha pesado en ello. */
export interface Evaluation {
  /** De 0 a 100 o algo más. */
  score: number;
  /** Lo que ha influido, con su valor. Sirve para explicar la decisión. */
  reasons: Record<string, number>;
}

/** Algo que un habitante puede hacer. Cada una vive en su archivo y no conoce a las demás. */
export interface Action {
  name: string;
  /** Devuelve null si ahora mismo no puede hacerla. No modifica nada ni usa el azar. */
  evaluate(person: Person, world: World, config: Config): Evaluation | null;
  start(person: Person, world: World, config: Config): void;
  /** Avanza un paso. Devuelve true cuando ha terminado. */
  step(person: Person, world: World, config: Config): boolean;
}
