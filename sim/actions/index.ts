import type { Action } from './action.ts';
import { eat } from './eat.ts';
import { rest } from './rest.ts';
import { searchFood } from './search-food.ts';
import { sleep } from './sleep.ts';
import { stroll } from './stroll.ts';

/** Único punto de registro de las acciones. */
export const ACTIONS: readonly Action[] = [eat, rest, searchFood, sleep, stroll];
