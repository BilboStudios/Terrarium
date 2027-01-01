// Formato de un día grabado. Lo escribe herramientas/record.ts y la vista solo lo reproduce.

import type { Look, PersonRef } from './person.ts';

export const RECORDING_VERSION = 6;

export interface Recording {
  version: typeof RECORDING_VERSION;
  /** Paso del mundo en el que empieza la grabación. */
  startStep: number;
  /** Número de instantes grabados. */
  frames: number;
  time: { minutesPerStep: number; daysPerYear: number };
  map: { width: number; height: number; water: string; terrain: string };
  bushes: Array<{ cell: number; food: number }>;
  /** Cambios de comida: instante, arbusto y comida que queda. Por orden. */
  bushChanges: Array<[frame: number, bush: number, food: number]>;
  trees: Array<{ cell: number; wood: number }>;
  /** Cambios de leña: instante, árbol y ramas que quedan. Por orden. */
  treeChanges: Array<[frame: number, tree: number, wood: number]>;
  /** Hogueras: primer instante en el que arden y primero en el que ya no. Null si siguen encendidas al acabar. */
  fires: Array<{ cell: number; from: number; to: number | null }>;
  /** Animales. Falta en los días grabados antes de que los hubiera. */
  animals?: RecordedAnimal[];
  /** Leña que lleva una choza terminada. */
  hutWood: number;
  /** Chozas: primer instante en el que están y primero en el que ya no. Null si siguen al acabar. */
  huts: Array<{ cell: number; wood: number; from: number; to: number | null }>;
  /** Cambios de leña de cada choza: instante, choza y leña puesta. Por orden. */
  hutChanges: Array<[frame: number, hut: number, wood: number]>;
  people: RecordedPerson[];
  /** Sucesos destacados de la grabación y unos pocos anteriores, del más antiguo al más reciente. */
  news: NewsItem[];
}

export interface RecordedAnimal {
  id: number;
  species: 'rabbit' | 'deer';
  /** Instante en el que termina de crecer. Negativo si ya era adulto. */
  grownAt: number;
  /** Primer instante en el que ya no está. Null si sigue al acabar. */
  to: number | null;
  /** Instante y casilla cada vez que se mueve. El primero es cuando aparece. */
  moves: Array<[frame: number, cell: number]>;
}

export type LifeStage = 'infant' | 'child' | 'adult' | 'elder';

export interface NewsItem {
  step: number;
  type: string;
  /** Tipo del suceso que lo causó. Si fue una pelea que ganó el protagonista, `won-dispute`. */
  cause: string | null;
  people: PersonRef[];
}

export interface RecordedPerson extends PersonRef {
  stage: LifeStage;
  /** Primer instante en el que aparece. */
  from: number;
  /** Casilla en cada instante desde el primero. Si se acaba antes, ya no está. */
  cells: number[];
  /** Cambios de actividad, por orden: instante, nombre, con quién y qué pesó en la decisión. Sin nombre si está parado. */
  activities: Array<[frame: number, activity: string | null, other: number | null, reasons: Record<string, number>]>;
}

export interface VisiblePerson {
  id: number;
  sex: 'female' | 'male';
  look?: Look;
  stage: LifeStage;
  /** Posición en casillas, con decimales mientras camina. */
  x: number;
  y: number;
  /** -1 si camina hacia la izquierda, 1 hacia la derecha y 0 si está parado. */
  walking: -1 | 0 | 1;
  /** Qué está haciendo, o null si no consta. */
  activity: string | null;
}

export function parseRecording(data: unknown): Recording {
  const recording = data as Recording;
  if (recording?.version !== RECORDING_VERSION) throw new Error('Esta grabación no se puede leer');
  return recording;
}

/** Dónde está cada habitante en un instante, que puede caer entre dos grabados. */
export function peopleAt(recording: Recording, time: number): VisiblePerson[] {
  const { width } = recording.map;
  const frame = Math.floor(time);
  const progress = time - frame;
  const visible: VisiblePerson[] = [];
  for (const { id, sex, look, stage, from, cells, activities } of recording.people) {
    const cell = cells[frame - from];
    if (cell === undefined) continue;
    const next = cells[frame - from + 1] ?? cell;
    const x = cell % width;
    const y = Math.floor(cell / width);
    const dx = (next % width) - x;
    const dy = Math.floor(next / width) - y;
    const walking = next === cell ? 0 : dx < 0 ? -1 : 1;
    visible.push({ id, sex, ...(look && { look }), stage, x: x + dx * progress, y: y + dy * progress, walking, activity: activityAt(activities, frame)?.[1] ?? null });
  }
  return visible;
}

export interface Doing {
  activity: string | null;
  /** Con quién, si es con alguien. */
  other: number | null;
  reasons: Record<string, number>;
}

/** Qué hace una persona en un instante. Null si no está en la grabación en ese momento. */
export function doingAt(recording: Recording, id: number, time: number): Doing | null {
  const frame = Math.floor(time);
  const person = recording.people.find((candidate) => candidate.id === id);
  if (person?.cells[frame - person.from] === undefined) return null;
  const [, activity = null, other = null, reasons = {}] = activityAt(person.activities, frame) ?? [];
  return { activity, other, reasons };
}

function activityAt(activities: RecordedPerson['activities'], frame: number): RecordedPerson['activities'][number] | null {
  return activities[lastBefore(activities, frame)] ?? null;
}

/** Posición del último cambio que ya ha ocurrido, o -1. Van por orden de instante. */
function lastBefore(changes: ReadonlyArray<readonly [frame: number, ...rest: unknown[]]>, frame: number): number {
  let low = 0;
  let high = changes.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((changes[middle]?.[0] ?? Infinity) <= frame) low = middle + 1;
    else high = middle;
  }
  return low - 1;
}

/** Comida de cada arbusto en un instante. */
export function foodAt(recording: Recording, time: number): number[] {
  return amountsAt(recording.bushes.map(({ food }) => food), recording.bushChanges, time);
}

/** Leña de cada árbol en un instante. */
export function woodAt(recording: Recording, time: number): number[] {
  return amountsAt(recording.trees.map(({ wood }) => wood), recording.treeChanges, time);
}

function amountsAt(amounts: number[], changes: Recording['bushChanges'], time: number): number[] {
  for (const [frame, index, left] of changes) {
    if (frame > time) break;
    amounts[index] = left;
  }
  return amounts;
}

export interface VisibleHut {
  cell: number;
  /** De 0, recién empezada, a 1, terminada. */
  progress: number;
}

/** Chozas que hay en un instante. */
export function hutsAt(recording: Recording, time: number): VisibleHut[] {
  const wood = amountsAt(recording.huts.map((hut) => hut.wood), recording.hutChanges, time);
  return recording.huts.flatMap(({ cell, from, to }, i) =>
    from <= time && (to === null || time < to) ? [{ cell, progress: Math.min(1, (wood[i] ?? 0) / recording.hutWood) }] : [],
  );
}

/** Quiénes duermen dentro de una choza, con los bebés que tengan en brazos. Se identifican por su número. */
export function insideHuts(recording: Recording, huts: readonly VisibleHut[], people: readonly VisiblePerson[]): Map<number, number> {
  const { width } = recording.map;
  const built = new Set(huts.filter(({ progress }) => progress === 1).map(({ cell }) => cell));
  const cellOf = ({ x, y }: VisiblePerson) => y * width + x;
  const occupied = new Set(people.filter((p) => p.activity === 'sleep' && p.walking === 0 && built.has(cellOf(p))).map(cellOf));
  return new Map(
    people
      .filter((p) => (p.activity === 'sleep' || p.stage === 'infant') && p.walking === 0 && occupied.has(cellOf(p)))
      .map((p) => [p.id, cellOf(p)]),
  );
}

export interface VisibleAnimal {
  id: number;
  species: RecordedAnimal['species'];
  young: boolean;
  /** Posición en casillas, con decimales mientras se mueve. */
  x: number;
  y: number;
  moving: boolean;
  /** Hacia dónde mira: -1 a la izquierda y 1 a la derecha. */
  facing: -1 | 1;
}

/** Dónde está cada animal en un instante, que puede caer entre dos grabados. */
export function animalsAt(recording: Recording, time: number): VisibleAnimal[] {
  const { width } = recording.map;
  const frame = Math.floor(time);
  const visible: VisibleAnimal[] = [];
  for (const { id, species, grownAt, to, moves } of recording.animals ?? []) {
    if (to !== null && frame >= to) continue;
    const last = lastBefore(moves, frame);
    const cell = moves[last]?.[1];
    if (cell === undefined) continue;
    const after = moves[last + 1];
    const next = after?.[0] === frame + 1 ? after[1] : cell;
    const x = cell % width;
    const y = Math.floor(cell / width);
    const progress = time - frame;
    visible.push({
      id,
      species,
      young: frame < grownAt,
      x: x + ((next % width) - x) * progress,
      y: y + (Math.floor(next / width) - y) * progress,
      moving: next !== cell,
      facing: facingAfter(moves, next === cell ? last : last + 1, width) ?? (id % 2 === 0 ? 1 : -1),
    });
  }
  return visible;
}

/** El sentido del último movimiento que no fue en vertical. */
function facingAfter(moves: RecordedAnimal['moves'], index: number, width: number): -1 | 1 | null {
  for (let i = index; i > 0; i--) {
    const dx = ((moves[i]?.[1] ?? 0) % width) - ((moves[i - 1]?.[1] ?? 0) % width);
    if (dx !== 0) return dx < 0 ? -1 : 1;
  }
  return null;
}

/** Hogueras encendidas en un instante. */
export function firesAt(recording: Recording, time: number): Recording['fires'] {
  return recording.fires.filter(({ from, to }) => from <= time && (to === null || time < to));
}

/** Momento de un paso del mundo, para fechar sucesos. */
export function clockAtStep(recording: Recording, step: number): Clock {
  return clockAt(recording, step - recording.startStep);
}

export interface Clock {
  year: number;
  day: number;
  /** Hora con decimales, de 0 a 24. */
  hour: number;
}

export function clockAt(recording: Recording, time: number): Clock {
  const { minutesPerStep, daysPerYear } = recording.time;
  const minutes = (recording.startStep + time) * minutesPerStep;
  const days = Math.floor(minutes / (24 * 60));
  return {
    year: Math.floor(days / daysPerYear) + 1,
    day: (days % daysPerYear) + 1,
    hour: (minutes / 60) % 24,
  };
}
