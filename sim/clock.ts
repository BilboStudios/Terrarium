// El tiempo del mundo es un número entero de pasos desde su comienzo.

export const MINUTES_PER_STEP = 10;
export const STEPS_PER_HOUR = 60 / MINUTES_PER_STEP;
export const STEPS_PER_DAY = 24 * STEPS_PER_HOUR;
export const DAYS_PER_YEAR = 24;
export const STEPS_PER_YEAR = DAYS_PER_YEAR * STEPS_PER_DAY;

export interface Moment {
  /** El primer año y el primer día son el 1. */
  year: number;
  day: number;
  hour: number;
  minute: number;
}

export function momentAt(step: number): Moment {
  const stepOfYear = step % STEPS_PER_YEAR;
  const stepOfDay = stepOfYear % STEPS_PER_DAY;
  return {
    year: Math.floor(step / STEPS_PER_YEAR) + 1,
    day: Math.floor(stepOfYear / STEPS_PER_DAY) + 1,
    hour: Math.floor(stepOfDay / STEPS_PER_HOUR),
    minute: (stepOfDay % STEPS_PER_HOUR) * MINUTES_PER_STEP,
  };
}
