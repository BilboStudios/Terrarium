import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = join(import.meta.dirname, '..');

/** Compila la vista y la deja en una carpeta, sin tocar los días que ya haya en ella. */
export function buildPage(directory: string): void {
  mkdirSync(directory, { recursive: true });
  const tsc = join(ROOT, 'node_modules/typescript/bin/tsc');
  const options = ['-p', join(ROOT, 'web'), '--noEmit', 'false', '--outDir', resolve(directory)];
  execFileSync(process.execPath, [tsc, ...options], { stdio: 'inherit' });
  for (const file of ['index.html', 'privacidad.html', 'style.css']) cpSync(join(ROOT, 'web', file), join(directory, file));
}
