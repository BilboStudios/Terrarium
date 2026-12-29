import { act } from './act.ts';
import { coexist } from './coexist.ts';
import { dispute } from './dispute.ts';
import { growBushes } from './grow-bushes.ts';
import { needs } from './needs.ts';
import type { Rule } from './rule.ts';
import { walk } from './walk.ts';

/** Único punto de registro de las reglas. Se ejecutan en este orden. */
export const RULES: readonly Rule[] = [growBushes, needs, dispute, act, walk, coexist];
