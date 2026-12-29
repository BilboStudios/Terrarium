// Lo ejecuta .github/workflows/tareas.yml. No recibe el texto de ningún comentario.
import { attendClaims, releaseStale } from './bot.ts';
import { ghApi } from './github.ts';

const repo = process.env['GITHUB_REPOSITORY'];
if (!repo) throw new Error('Falta GITHUB_REPOSITORY');

const api = ghApi();
if (process.argv[2] === 'liberar') {
  const released = await releaseStale(api, repo, Date.now());
  console.log(released.length ? `Liberadas: ${released.join(', ')}` : 'Nada que liberar.');
}
await attendClaims(api, repo, Date.now());
