import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

type Ban = readonly [pattern: RegExp, reason: string];

export const SIM_BANS: readonly Ban[] = [
  [/\bMath\s*\.\s*random\b/, 'Math.random: usa el generador de azar del mundo'],
  [/\bDate\s*\.\s*now\b|\bnew\s+Date\b/, 'Date: usa el reloj del mundo'],
  [/\b(?:from|import)\s*\(?\s*['"](?!\.\.?\/)/, 'import externo: sim/ no tiene dependencias'],
  [/\b(?:from|import)\s*\(?\s*['"][^'"]*\/(?:web|herramientas)\//, 'import de web/ o herramientas/'],
];

/** La vista solo lee datos publicados: no puede traerse reglas del mundo. */
export const WEB_BANS: readonly Ban[] = [
  [/\b(?:from|import)\s*\(?\s*['"][^'"]*\/(?:sim|herramientas)\//, 'import de sim/ o herramientas/'],
];

/** Devuelve las normas que incumple un archivo. */
export function findViolations(source: string, bans: readonly Ban[]): string[] {
  return bans.filter(([pattern]) => pattern.test(source)).map(([, reason]) => reason);
}

/** Revisa todos los archivos de una carpeta, salvo los tests. */
export function checkDirectory(directory: string, bans: readonly Ban[]): string[] {
  return readdirSync(directory, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
    .sort()
    .flatMap((file) =>
      findViolations(readFileSync(join(directory, file), 'utf8'), bans).map((reason) => `${file}: ${reason}`),
    );
}
