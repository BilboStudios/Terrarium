import { run } from './github.ts';
import { branchName } from './rules.ts';

/** Saca "dueño/repo" de la dirección de un remoto, sea https o ssh. */
export function parseRemote(url: string): string {
  const match = /([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(url.trim());
  if (!match) throw new Error('El remoto origin no parece un repositorio de GitHub.');
  return `${match[1]}/${match[2]}`;
}

async function succeeds(args: string[], cwd: string): Promise<boolean> {
  return run('git', ['-C', cwd, ...args]).then(
    () => true,
    () => false,
  );
}

/** Se coloca en la rama de la tarea: la local, la ya subida o una nueva desde el main original. */
export async function prepareBranch(repo: string, issue: number, cwd = '.'): Promise<void> {
  const branch = branchName(issue);
  if (await succeeds(['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`], cwd)) {
    await run('git', ['-C', cwd, 'switch', branch]);
    return;
  }
  if (await succeeds(['fetch', 'origin', `+refs/heads/${branch}:refs/remotes/origin/${branch}`], cwd)) {
    await run('git', ['-C', cwd, 'switch', '--track', '-c', branch, `origin/${branch}`]);
    return;
  }
  await run('git', ['-C', cwd, 'fetch', await remoteFor(repo, cwd), 'main']);
  await run('git', ['-C', cwd, 'switch', '--no-track', '-c', branch, 'FETCH_HEAD']);
}

async function remoteFor(repo: string, cwd: string): Promise<string> {
  for (const remote of (await run('git', ['-C', cwd, 'remote'])).split('\n').filter(Boolean)) {
    const url = await run('git', ['-C', cwd, 'remote', 'get-url', remote]);
    if (parseRemote(url).toLowerCase() === repo.toLowerCase()) return remote;
  }
  return `https://github.com/${repo}.git`;
}
