import type { Action } from './action.ts';

/** Caminar desde el borde del mapa hasta la gente. No se elige: es lo que hace un forastero al llegar. */
export const arrive: Action = {
  name: 'arrive',
  evaluate: () => null,
  start() {},
  step: (person) => person.path.length === 0,
};
