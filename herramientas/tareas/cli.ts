import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { claimTask } from './claim.ts';
import { prepareBranch, parseRemote } from './git.ts';
import { ghApi, run } from './github.ts';
import { branchName, LEVELS, TYPES } from './rules.ts';

const USAGE = `Uso: npm run tarea -- [--nivel ${LEVELS.join('|')}] [--tipo ${TYPES.join('|')}]`;

/** Quita caracteres de control para que un texto ajeno no pueda manipular la terminal. */
const printable = (text: string): string => text.replace(/[^\P{C}\n]/gu, '');

function readFilters(): { level?: string | undefined; type?: string | undefined } {
  try {
    const { values } = parseArgs({ options: { nivel: { type: 'string' }, tipo: { type: 'string' } } });
    const { nivel, tipo } = values;
    if (nivel !== undefined && !(LEVELS as readonly string[]).includes(nivel)) throw new Error();
    if (tipo !== undefined && !(TYPES as readonly string[]).includes(tipo)) throw new Error();
    return { level: nivel, type: tipo };
  } catch {
    throw new Error(USAGE);
  }
}

async function main(): Promise<void> {
  const filters = readFilters();
  if ((await run('git', ['status', '--porcelain'])).trim()) {
    throw new Error('Hay cambios sin guardar. Haz commit antes de coger otra tarea.');
  }
  const api = ghApi();
  const { login } = await api.get<{ login: string }>('user');
  const origin = parseRemote(await run('git', ['remote', 'get-url', 'origin']));
  const info = await api.get<{ full_name: string; parent?: { full_name: string } }>(`repos/${origin}`);
  // Desde un fork, las tareas están en el repo original.
  const repo = info.parent?.full_name ?? info.full_name;

  console.log(`Buscando una tarea libre en ${repo}...`);
  const result = await claimTask(api, repo, login, filters, { sleep, attempts: 36, intervalMs: 5000 });
  if (result.kind === 'none') {
    console.log('No hay ninguna tarea libre con esos filtros.');
    return;
  }
  const { number, title, body } = result.issue;
  if (result.kind === 'timeout') {
    throw new Error(
      `La #${number} no se ha confirmado a tiempo. Vuelve a ejecutar el comando en unos minutos: si se confirma, seguirás con ella.`,
    );
  }
  await prepareBranch(repo, number);
  console.log(
    `${result.kind === 'resumed' ? 'Sigues con' : 'Reservada'} la #${number}: ${printable(title)}\n` +
      `Rama: ${branchName(number)}\n\n${printable(body ?? '')}\n\n` +
      `Al terminar, abre una pull request a main con "Closes #${number}".`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
