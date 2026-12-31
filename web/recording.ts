// Formato de un día grabado. Lo escribe herramientas/record.ts y la vista solo lo reproduce.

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

export type LifeStage = 'infant' | 'child' | 'adult' | 'elder';

export interface NewsItem {
  step: number;
  type: string;
  /** Tipo del suceso que lo causó. Si fue una pelea que ganó el protagonista, `won-dispute`. */
  cause: string | null;
  people: Array<{ id: number; sex: 'female' | 'male' }>;
}

export interface RecordedPerson {
  id: number;
  sex: 'female' | 'male';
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
  for (const { id, sex, stage, from, cells, activities } of recording.people) {
    const cell = cells[frame - from];
    if (cell === undefined) continue;
    const next = cells[frame - from + 1] ?? cell;
    const x = cell % width;
    const y = Math.floor(cell / width);
    const dx = (next % width) - x;
    const dy = Math.floor(next / width) - y;
    const walking = next === cell ? 0 : dx < 0 ? -1 : 1;
    visible.push({ id, sex, stage, x: x + dx * progress, y: y + dy * progress, walking, activity: activityAt(activities, frame)?.[1] ?? null });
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
  // Búsqueda binaria del último cambio que ya ha ocurrido.
  let low = 0;
  let high = activities.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((activities[middle]?.[0] ?? Infinity) <= frame) low = middle + 1;
    else high = middle;
  }
  return activities[low - 1] ?? null;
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
