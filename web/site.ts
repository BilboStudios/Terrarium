// Índice de lo publicado: qué días hay y a qué momento real corresponde cada paso del mundo.

export const SITE_VERSION = 1;

export interface Site {
  version: typeof SITE_VERSION;
  /** Formato de los días. Si cambia, las páginas abiertas tienen que recargarse. */
  recordingVersion: number;
  stepsPerDay: number;
  /** Días disponibles, ambos incluidos. El primero del mundo es el 0. */
  firstDay: number;
  lastDay: number;
  /** Paso en el que se abre la página si no está en directo. */
  startStep: number;
  /** Null si es una grabación suelta. */
  live: {
    /** Momento real del paso 0, en milisegundos. */
    epoch: number;
    msPerStep: number;
  } | null;
}

export const dayFile = (day: number): string => `day-${day}.json`;

export function parseSite(data: unknown): Site {
  const site = data as Site;
  if (site?.version !== SITE_VERSION) throw new Error('La página y el mundo son de versiones distintas');
  return site;
}

/** Paso del mundo, con decimales, que corresponde a un momento real. */
export function liveStep(live: NonNullable<Site['live']>, now: number): number {
  return Math.max(0, (now - live.epoch) / live.msPerStep);
}

/** Último paso que se puede enseñar: nunca más allá de ahora ni de lo publicado. */
export function lastVisibleStep(site: Site, now: number): number {
  const published = (site.lastDay + 1) * site.stepsPerDay;
  return site.live ? Math.min(liveStep(site.live, now), published) : published;
}
