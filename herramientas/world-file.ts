import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { deserializeWorld, serializeWorld } from '../sim/save.ts';
import type { World } from '../sim/world.ts';

/** Guarda el mundo. Escribe aparte y renombra, para no dejar un archivo a medias si se corta. */
export function saveWorldFile(path: string, world: World): void {
  const temporary = `${path}.tmp`;
  writeFileSync(temporary, serializeWorld(world));
  renameSync(temporary, path);
}

export function loadWorldFile(path: string): World {
  return deserializeWorld(readFileSync(path, 'utf8'));
}
