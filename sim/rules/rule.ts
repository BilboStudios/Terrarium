import type { Config } from '../config.ts';
import type { World } from '../world.ts';

/** Una regla del mundo. Se ejecuta una vez en cada paso. */
export interface Rule {
  name: string;
  step(world: World, config: Config): void;
}
