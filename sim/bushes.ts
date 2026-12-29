import type { BushConfig } from './config.ts';
import type { Bush } from './map.ts';

/** Avanza un paso el crecimiento de un arbusto. */
export function growBush(bush: Bush, config: BushConfig): void {
  if (bush.food >= config.maxFood) {
    bush.growth = 0;
    return;
  }
  bush.growth++;
  if (bush.growth >= config.stepsPerFood) {
    bush.food++;
    bush.growth = 0;
  }
}

/** Coge una unidad de comida. Devuelve false si el arbusto está vacío. */
export function takeFood(bush: Bush): boolean {
  if (bush.food === 0) return false;
  bush.food--;
  return true;
}
