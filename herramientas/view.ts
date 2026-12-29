// npm run vista: simula, graba, genera la página en dist/ y la sirve en este ordenador.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { execFileSync } from 'node:child_process';
import { STEPS_PER_DAY, STEPS_PER_HOUR } from '../sim/clock.ts';
import { DEFAULT_CONFIG } from '../sim/config.ts';
import { advance, createWorld } from '../sim/world.ts';
import { record } from './record.ts';

const ROOT = join(import.meta.dirname, '..');
const DIST = join(ROOT, 'dist');
const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

const { values } = parseArgs({
  options: {
    semilla: { type: 'string', default: '1' },
    dias: { type: 'string', default: '5' },
    habitantes: { type: 'string', default: String(DEFAULT_CONFIG.settlers.count) },
    puerto: { type: 'string', default: '8080' },
    'solo-generar': { type: 'boolean', default: false },
  },
});

function wholeNumber(name: 'semilla' | 'dias' | 'habitantes' | 'puerto'): number {
  const value = Number(values[name]);
  if (!Number.isSafeInteger(value) || value < 0) throw new Error(`--${name} tiene que ser un número entero`);
  return value;
}

const config = { ...DEFAULT_CONFIG, settlers: { ...DEFAULT_CONFIG.settlers, count: wholeNumber('habitantes') } };
const world = createWorld(wholeNumber('semilla'), config);
// El mundo empieza a medianoche: se graba desde las 8 para que lo primero que se vea sea de día.
advance(world, config, 8 * STEPS_PER_HOUR);
const recording = record(world, config, wholeNumber('dias') * STEPS_PER_DAY);

rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST);
const tsc = join(ROOT, 'node_modules/typescript/bin/tsc');
execFileSync(process.execPath, [tsc, '-p', join(ROOT, 'web'), '--noEmit', 'false', '--outDir', DIST], { stdio: 'inherit' });
for (const file of ['index.html', 'style.css']) cpSync(join(ROOT, 'web', file), join(DIST, file));
writeFileSync(join(DIST, 'recording.json'), JSON.stringify(recording));
console.log('Página generada en dist/');

if (!values['solo-generar']) {
  const port = wholeNumber('puerto');
  createServer(async (request, response) => {
    const name = new URL(request.url ?? '/', 'http://localhost').pathname.slice(1) || 'index.html';
    try {
      // Solo se sirven archivos sueltos de dist/, nunca otras carpetas.
      if (!/^[\w-]+\.\w+$/.test(name)) throw new Error();
      const content = await readFile(join(DIST, name));
      response.writeHead(200, { 'content-type': CONTENT_TYPES[extname(name)] ?? 'application/octet-stream' });
      response.end(content);
    } catch {
      response.writeHead(404).end();
    }
  }).listen(port, '127.0.0.1', () => console.log(`Ábrela en http://localhost:${port}`));
}
