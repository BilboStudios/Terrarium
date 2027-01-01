// npm run directo: lleva el mundo hasta la hora actual y deja lista la web en directo.
// Está pensado para ejecutarse cada hora. Crea el mundo la primera vez y luego lo continúa.
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { DEFAULT_CONFIG } from '../sim/config.ts';
import { BACKEND } from '../web/backend.ts';
import { fetchGuests } from './guests.ts';
import { buildPage } from './page.ts';
import { advanceLive } from './site.ts';

const { values } = parseArgs({
  options: {
    carpeta: { type: 'string', default: 'directo' },
    semilla: { type: 'string', default: '1' },
  },
});
const seed = Number(values.semilla);
if (!Number.isSafeInteger(seed) || seed < 0) throw new Error('--semilla tiene que ser un número entero');

// Si el servicio de cuentas falla, el mundo sigue sin esperar a nadie.
const guests = BACKEND
  ? await fetchGuests(BACKEND).catch((error: unknown) => {
      console.warn('No se ha podido leer la lista de personajes:', error);
      return null;
    })
  : null;

const directory = join(values.carpeta, 'web');
const site = advanceLive(
  { directory, worldFile: join(values.carpeta, 'world.json'), now: Date.now(), seed, daysAhead: 48, daysKept: 48, guests },
  DEFAULT_CONFIG,
);
buildPage(directory);
console.log(`Publicable en ${directory}: días ${site.firstDay} a ${site.lastDay}`);
