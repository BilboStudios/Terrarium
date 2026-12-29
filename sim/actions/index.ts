import type { Action } from './action.ts';
import { rest } from './rest.ts';
import { stroll } from './stroll.ts';

/** Único punto de registro de las acciones. */
export const ACTIONS: readonly Action[] = [rest, stroll];
