// Guarda y recupera el mundo en directo como archivos de una release de GitHub.
// Lo ejecuta .github/workflows/directo.yml: `traer` antes de avanzar y `guardar` después.
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { run } from './tareas/github.ts';

export const RELEASE = 'mundo-en-directo';
const DAY_MS = 24 * 60 * 60 * 1000;
/** Se conservan todas las copias recientes y una al día de las anteriores. */
const KEEP_ALL_MS = 2 * DAY_MS;
const KEEP_DAILY_MS = 30 * DAY_MS;

export interface Backup {
  name: string;
  createdAt: string;
}

export type Gh = (args: string[]) => Promise<string>;

const newestFirst = (backups: readonly Backup[]) => [...backups].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

/** Copias que ya sobran. La más reciente no sobra nunca. */
export function expired(backups: readonly Backup[], now: number): string[] {
  const days = new Set<string>();
  return newestFirst(backups)
    .filter(({ createdAt }, i) => {
      const age = now - Date.parse(createdAt);
      const day = createdAt.slice(0, 10);
      const lastOfDay = !days.has(day);
      days.add(day);
      return i > 0 && age > KEEP_ALL_MS && !(lastOfDay && age <= KEEP_DAILY_MS);
    })
    .map(({ name }) => name);
}

/** Copias guardadas, o null si todavía no se ha creado ningún mundo. */
export async function listBackups(gh: Gh, repo: string): Promise<Backup[] | null> {
  let release: string;
  try {
    release = await gh(['api', `repos/${repo}/releases/tags/${RELEASE}`, '--jq', '.id']);
  } catch (error) {
    // Cualquier otro fallo no significa que no haya mundo, y crear otro lo perdería.
    if (/HTTP 404/.test((error as Error).message)) return null;
    throw error;
  }
  const lines = await gh([
    'api',
    '--paginate',
    `repos/${repo}/releases/${release.trim()}/assets?per_page=100`,
    '--jq',
    '.[] | select(.state == "uploaded") | {name, createdAt: .created_at} | tojson',
  ]);
  return lines.split('\n').filter(Boolean).map((line) => JSON.parse(line) as Backup);
}

export async function restore(gh: Gh, repo: string, directory: string): Promise<string | null> {
  const backups = await listBackups(gh, repo);
  if (!backups) return null;
  const latest = newestFirst(backups)[0];
  if (!latest) throw new Error(`La release ${RELEASE} no tiene ninguna copia del mundo`);
  mkdirSync(directory, { recursive: true });
  await gh(['release', 'download', RELEASE, '--repo', repo, '--pattern', latest.name, '--dir', directory]);
  const file = join(directory, latest.name);
  await run('tar', ['-xzf', file, '-C', directory]);
  rmSync(file);
  return latest.name;
}

export async function save(gh: Gh, repo: string, directory: string, now: number): Promise<string> {
  const name = `mundo-${new Date(now).toISOString().slice(0, 19).replaceAll(':', '-')}.tar.gz`;
  const days = readdirSync(join(directory, 'web')).filter((file) => /^(site|day-\d+)\.json$/.test(file));
  const path = join(directory, name);
  await run('tar', ['-czf', path, '-C', directory, 'world.json', ...days.map((file) => `web/${file}`)]);
  if ((await listBackups(gh, repo)) === null) {
    const notes = 'Copias del mundo en directo. Las crea y las borra la publicación automática.';
    await gh(['release', 'create', RELEASE, path, '--repo', repo, '--title', 'Mundo en directo', '--notes', notes, '--prerelease']);
  } else {
    await gh(['release', 'upload', RELEASE, path, '--repo', repo]);
  }
  rmSync(path);
  for (const old of expired((await listBackups(gh, repo)) ?? [], now)) {
    await gh(['release', 'delete-asset', RELEASE, old, '--repo', repo, '--yes']);
  }
  return name;
}

if (import.meta.main) {
  const repo = process.env['GITHUB_REPOSITORY'];
  if (!repo) throw new Error('Falta GITHUB_REPOSITORY');
  const [action, directory = 'directo'] = process.argv.slice(2);
  const gh: Gh = (args) => run('gh', args);
  if (action === 'traer') console.log((await restore(gh, repo, directory)) ?? 'Todavía no hay mundo: se creará uno.');
  else if (action === 'guardar') console.log(await save(gh, repo, directory, Date.now()));
  else throw new Error('Uso: backups.ts traer|guardar [carpeta]');
}
