import { growBushes } from './grow-bushes.ts';
import type { Rule } from './rule.ts';
import { walk } from './walk.ts';
import { wander } from './wander.ts';

/** Único punto de registro de las reglas. Se ejecutan en este orden. */
export const RULES: readonly Rule[] = [growBushes, wander, walk];
