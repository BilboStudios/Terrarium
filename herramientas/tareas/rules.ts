import { type Api, getOrNull, type Issue, type PullRequest } from './github.ts';

export const APPROVED = 'aprobada';
export const CLAIM = '/cojo';
export const BOT = 'github-actions[bot]';
export const LEVELS = ['facil', 'media', 'dificil'] as const;
export const TYPES = ['logica', 'texto', 'arte', 'revision'] as const;

export type Outcome = 'asignada' | 'rechazada';

export const branchName = (issue: number): string => `tarea/${issue}`;

export function hasLabel(issue: Issue, label: string): boolean {
  return issue.labels.some(({ name }) => name === label);
}

export function isAssignedTo(issue: Issue, login: string): boolean {
  return issue.assignees.some((user) => user.login.toLowerCase() === login.toLowerCase());
}

/** La primera línea tiene que ser exactamente `/cojo`. Lo demás se ignora: algunas herramientas añaden una firma. */
export function isClaim(body: string | null): boolean {
  return body?.split('\n', 1)[0]?.trim() === CLAIM;
}

/** Lee la línea "Depende de: #5, #6" de la descripción. */
export function parseDependencies(body: string | null): number[] {
  const line = /^[\s*-]*Depende de:[* ]*(.*)$/im.exec(body ?? '')?.[1] ?? '';
  return [...line.matchAll(/#(\d+)/g)].map((match) => Number(match[1]));
}

export async function openDependencies(api: Api, repo: string, issue: Issue): Promise<number[]> {
  const open: number[] = [];
  for (const number of parseDependencies(issue.body)) {
    const dependency = await getOrNull<Issue>(api, `repos/${repo}/issues/${number}`);
    if (dependency?.state !== 'closed') open.push(number);
  }
  return open;
}

/** Pull requests abiertas de la tarea, hechas por alguna de esas personas. */
export function pullsForTask(pulls: PullRequest[], issue: number, logins: string[]): PullRequest[] {
  const authors = logins.map((login) => login.toLowerCase());
  return pulls.filter(
    (pull) => pull.head.ref === branchName(issue) && authors.includes(pull.user?.login.toLowerCase() ?? ''),
  );
}

/** Tareas que la persona tiene reservadas y todavía no están en revisión. */
export async function tasksInProgress(api: Api, repo: string, login: string): Promise<Issue[]> {
  const mine = (
    await api.list<Issue>(
      `repos/${repo}/issues?state=open&labels=${APPROVED}&assignee=${encodeURIComponent(login)}`,
    )
  ).filter((issue) => !issue.pull_request);
  if (mine.length === 0) return [];
  const pulls = await api.list<PullRequest>(`repos/${repo}/pulls?state=open`);
  return mine.filter((issue) => !pullsForTask(pulls, issue.number, [login]).some((pull) => !pull.draft));
}

/** Marca invisible con la que la automatización responde a un comentario concreto. */
export const marker = (commentId: number, outcome: Outcome): string =>
  `<!-- cojo:${commentId}:${outcome} -->`;

export function parseMarker(body: string | null): { commentId: number; outcome: Outcome } | null {
  const match = /^<!-- cojo:(\d+):(asignada|rechazada) -->/.exec(body ?? '');
  return match ? { commentId: Number(match[1]), outcome: match[2] as Outcome } : null;
}
