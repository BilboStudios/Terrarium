import { act } from './act.ts';
import { ageing } from './ageing.ts';
import { births } from './births.ts';
import { breed } from './breed.ts';
import { burn } from './burn.ts';
import { care } from './care.ts';
import { coexist } from './coexist.ts';
import { couples } from './couples.ts';
import { dispute } from './dispute.ts';
import { graze } from './graze.ts';
import { growBushes } from './grow-bushes.ts';
import { growTrees } from './grow-trees.ts';
import { guests } from './guests.ts';
import { huts } from './huts.ts';
import { needs } from './needs.ts';
import { nicknames } from './nicknames.ts';
import type { Rule } from './rule.ts';
import { strangers } from './strangers.ts';
import { walk } from './walk.ts';

/** Único punto de registro de las reglas. Se ejecutan en este orden. */
export const RULES: readonly Rule[] = [
  growBushes,
  growTrees,
  burn,
  needs,
  ageing,
  dispute,
  act,
  walk,
  care,
  coexist,
  couples,
  births,
  huts,
  nicknames,
  strangers,
  guests,
  graze,
  breed,
];
