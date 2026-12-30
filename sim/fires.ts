import type { Config } from './config.ts';
import { distanceBetweenCells } from './map.ts';
import type { World } from './world.ts';

export interface Fire {
  cell: number;
  /** Pasos que le quedan antes de apagarse. */
  fuel: number;
}

/** La hoguera encendida más cercana a una casilla. */
export function nearestFire(world: World, cell: number): { fire: Fire; distance: number } | null {
  let nearest: { fire: Fire; distance: number } | null = null;
  for (const fire of world.fires) {
    const distance = distanceBetweenCells(world.map, cell, fire.cell);
    if (!nearest || distance < nearest.distance) nearest = { fire, distance };
  }
  return nearest;
}

/** Si es hora de hoguera: desde el atardecer hasta que amanece. */
export function isFireTime(hour: number, config: Config): boolean {
  return hour >= config.fires.eveningStart || hour < config.sleep.nightEnd;
}
