import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { STEPS_PER_DAY, STEPS_PER_HOUR } from '../sim/clock.ts';
import type { Config } from '../sim/config.ts';
import { type GuestRequest, updateGuests } from '../sim/guests.ts';
import { deserializeWorld, serializeWorld } from '../sim/save.ts';
import { createWorld, type World } from '../sim/world.ts';
import { GUESTS_FILE } from '../web/guests.ts';
import { paperFile } from '../web/paper.ts';
import { personFile } from '../web/person.ts';
import { type Recording, RECORDING_VERSION } from '../web/recording.ts';
import { dayFile, liveStep, parseSite, type Site, SITE_VERSION } from '../web/site.ts';
import { guestsFile } from './guests.ts';
import { lifeStories } from './people.ts';
import { papers } from './papers.ts';
import { record } from './record.ts';
import { loadWorldFile, saveWorldFile } from './world-file.ts';

/** Un día del mundo dura una hora real. */
export const MS_PER_STEP = (60 * 60 * 1000) / STEPS_PER_DAY;
const SITE_FILE = 'site.json';

function writeJson(path: string, data: unknown): void {
  writeFileSync(`${path}.tmp`, JSON.stringify(data));
  renameSync(`${path}.tmp`, path);
}

function isReadable(path: string): boolean {
  if (!existsSync(path)) return false;
  return (JSON.parse(readFileSync(path, 'utf8')) as Recording).version === RECORDING_VERSION;
}

/** Simula el día siguiente. Si se indica una carpeta, deja en ella su grabación. */
function advanceDay(world: World, config: Config, directory: string | null): void {
  const day = world.step / STEPS_PER_DAY;
  const recording = record(world, config, STEPS_PER_DAY);
  if (directory) writeJson(join(directory, dayFile(day)), recording);
}

/** Fichas y periódicos. Salen enteros del registro de sucesos, así que se rehacen cada vez. */
function writeStories(world: World, directory: string): void {
  for (const paper of papers(world)) writeJson(join(directory, paperFile(paper.year)), paper);
  for (const person of lifeStories(world)) writeJson(join(directory, personFile(person.id)), person);
}

/** Graba unos días seguidos, para verlos sin directo. */
export function recordSite(directory: string, world: World, config: Config, days: number): void {
  const firstDay = world.step / STEPS_PER_DAY;
  for (let i = 0; i < days; i++) advanceDay(world, config, directory);
  writeStories(world, directory);
  const site: Site = {
    version: SITE_VERSION,
    recordingVersion: RECORDING_VERSION,
    stepsPerDay: STEPS_PER_DAY,
    firstDay,
    lastDay: firstDay + days - 1,
    // El mundo empieza a medianoche: se abre a las 8 para que lo primero que se vea sea de día.
    startStep: firstDay * STEPS_PER_DAY + 8 * STEPS_PER_HOUR,
    live: null,
  };
  writeJson(join(directory, SITE_FILE), site);
}

export interface LiveOptions {
  /** Carpeta que se publica. */
  directory: string;
  /** Archivo del mundo, que no se publica. */
  worldFile: string;
  now: number;
  /** Semilla si hay que crear el mundo. */
  seed: number;
  /** Días que se preparan por adelantado, por si se retrasa o falla alguna ejecución. */
  daysAhead: number;
  /** Días pasados que se conservan. */
  daysKept: number;
  /** Personajes que ha pedido la gente. Null si no se ha podido saber: entonces se sigue con los que ya se conocían. */
  guests: readonly GuestRequest[] | null;
}

/** Lleva el mundo hasta la hora actual más el margen, y deja lista la carpeta que se publica. */
export function advanceLive(options: LiveOptions, config: Config): Site {
  const { directory, worldFile, now, seed, daysAhead, daysKept, guests } = options;
  const sitePath = join(directory, SITE_FILE);
  if (existsSync(worldFile) !== existsSync(sitePath)) {
    // Empezar de cero borraría un mundo entero sin querer.
    throw new Error('Falta el mundo guardado o su índice: hay que recuperar una copia');
  }
  mkdirSync(directory, { recursive: true });
  const resuming = existsSync(worldFile);
  const world = resuming ? loadWorldFile(worldFile) : createWorld(seed, config);
  const live = (resuming ? parseSite(JSON.parse(readFileSync(sitePath, 'utf8'))).live : null) ?? {
    epoch: now - 8 * STEPS_PER_HOUR * MS_PER_STEP,
    msPerStep: MS_PER_STEP,
  };

  const today = Math.floor(liveStep(live, now) / STEPS_PER_DAY);
  const oldest = Math.max(0, today - daysKept);
  const lastDay = today + daysAhead;
  // Se guarda el mundo al empezar hoy, no el del final: así los días por delante se rehacen en cada
  // ejecución, y un cambio en las reglas o en el formato se nota enseguida.
  let saved = '';
  while (world.step / STEPS_PER_DAY <= lastDay) {
    const day = world.step / STEPS_PER_DAY;
    if (day === today) {
      // Hoy y mañana ya se han podido ver o descargar.
      if (guests) updateGuests(world, guests, (today + 2) * STEPS_PER_DAY);
      saved = serializeWorld(world);
    }
    advanceDay(world, config, day >= oldest ? directory : null);
  }
  writeStories(world, directory);
  writeJson(join(directory, GUESTS_FILE), guestsFile(world, live));
  if (!saved) throw new Error('El mundo guardado va por delante de la hora actual');

  // Hacia atrás desde hoy, mientras no falte ningún día ni sea de un formato anterior.
  let firstDay = today;
  while (firstDay > oldest && isReadable(join(directory, dayFile(firstDay - 1)))) firstDay--;
  for (const file of readdirSync(directory)) {
    const day = Number(/^day-(\d+)\.json$/.exec(file)?.[1] ?? firstDay);
    if (day < firstDay || day > lastDay) rmSync(join(directory, file));
  }
  const site: Site = {
    version: SITE_VERSION,
    recordingVersion: RECORDING_VERSION,
    stepsPerDay: STEPS_PER_DAY,
    firstDay,
    lastDay,
    startStep: today * STEPS_PER_DAY,
    live,
  };
  saveWorldFile(worldFile, deserializeWorld(saved));
  writeJson(sitePath, site);
  return site;
}
