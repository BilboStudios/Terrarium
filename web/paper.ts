// Un número del periódico por cada año del mundo. Aquí están los datos; las frases, en paper-texts.ts.
import type { NewsItem } from './recording.ts';

export const PAPER_VERSION = 1;

export interface Story extends NewsItem {
  /** Número del suceso en el registro del mundo. */
  event: number;
  /** Cuántas noticias de este tipo hubo antes. Sirve para no repetir la misma frase. */
  turn: number;
  /** Datos sacados del registro que la noticia puede mencionar. Nada más puede aparecer en ella. */
  facts: Record<string, number>;
}

export interface Paper {
  version: typeof PAPER_VERSION;
  year: number;
  /** Primer paso del año siguiente: hasta entonces no se puede leer. */
  publishedAt: number;
  /** La primera es la de portada. */
  stories: Story[];
  figures: { population: number; births: number; deaths: number; couples: number };
}

export const paperFile = (year: number): string => `paper-${year}.json`;

export function parsePaper(data: unknown): Paper {
  const paper = data as Paper;
  if (paper?.version !== PAPER_VERSION) throw new Error('Este periódico no se puede leer');
  return paper;
}

/** Último número que ya ha salido en un paso del mundo. 0 si todavía no hay ninguno. */
export function latestPaper(step: number, stepsPerYear: number): number {
  return Math.floor(step / stepsPerYear);
}
