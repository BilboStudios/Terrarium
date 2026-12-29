import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const FORBIDDEN: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bMath\s*\.\s*random\b/, 'Math.random: usa el generador de azar del mundo'],
  [/\bDate\s*\.\s*now\b|\bnew\s+Date\b/, 'Date: usa el reloj del mundo'],
  [/\b(?:from|import)\s*\(?\s*['"](?!\.\.?\/)/, 'import externo: sim/ no tiene dependencias'],
  [/\b(?:from|import)\s*\(?\s*['"][^'"]*\/(?:web|herramientas)\//, 'import de web/ o herramientas/'],
];

/** Devuelve las normas de sim/ que incumple un archivo. */
export function findViolations(source: string): string[] {
  return FORBIDDEN.filter(([pattern]) => pattern.test(source)).map(([, reason]) => reason);
}

/** Revisa todos los archivos de una carpeta, salvo los tests. */
export function checkDirectory(directory: string): string[] {
  return readdirSync(directory, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
    .sort()
    .flatMap((file) =>
      findViolations(readFileSync(join(directory, file), 'utf8')).map((reason) => `${file}: ${reason}`),
    );
}
