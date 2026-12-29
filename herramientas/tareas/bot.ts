import { type Api, type Comment, getOrNull, type Issue, type PullRequest } from './github.ts';
import {
  APPROVED,
  BOT,
  branchName,
  CLAIM,
  hasLabel,
  marker,
  openDependencies,
  type Outcome,
  parseMarker,
  pullsForTask,
  tasksInProgress,
} from './rules.ts';

const DAY = 24 * 60 * 60 * 1000;
const LOOKBACK_DAYS = 3;
export const STALE_DAYS = 7;

/**
 * Atiende todos los `/cojo` sin respuesta, por orden de llegada.
 *
 * No mira solo el comentario que la ha lanzado: GitHub puede cancelar ejecuciones en espera,
 * y así la siguiente recoge lo que quedara pendiente.
 */
export async function attendClaims(api: Api, repo: string, now: number): Promise<void> {
  const since = new Date(now - LOOKBACK_DAYS * DAY).toISOString();
  const comments = await api.list<Comment>(`repos/${repo}/issues/comments?since=${since}`);
  const answered = new Set(
    comments
      .filter((comment) => comment.user?.login === BOT)
      .map((comment) => parseMarker(comment.body)?.commentId),
  );
  const claims = comments
    .filter((comment) => comment.body?.trim() === CLAIM && comment.user && comment.user.type !== 'Bot')
    .filter((comment) => !answered.has(comment.id))
    .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id - b.id);
  for (const claim of claims) await attendClaim(api, repo, claim);
}

async function attendClaim(api: Api, repo: string, claim: Comment): Promise<void> {
  const number = Number(/\/(\d+)$/.exec(claim.issue_url)?.[1]);
  const issue = await getOrNull<Issue>(api, `repos/${repo}/issues/${number}`);
  const login = claim.user?.login;
  if (!issue || issue.pull_request || !login) return;

  let outcome: Outcome = 'rechazada';
  let reason = await rejectionReason(api, repo, issue, login);
  if (!reason) {
    const updated = await api.send<Issue>('POST', `repos/${repo}/issues/${number}/assignees`, {
      assignees: [login],
    });
    // GitHub ignora sin avisar a quien no se puede asignar.
    if (updated.assignees.some((user) => user.login === login)) {
      outcome = 'asignada';
      reason = `Reservada para @${login}. Trabaja en la rama \`${branchName(number)}\`. Si pasan ${STALE_DAYS} días sin avances, se libera.`;
    } else {
      reason = `GitHub no permite asignar la tarea a @${login}.`;
    }
  }
  await api.send('POST', `repos/${repo}/issues/${number}/comments`, {
    body: `${marker(claim.id, outcome)}\n${reason}`,
  });
}

async function rejectionReason(api: Api, repo: string, issue: Issue, login: string): Promise<string | null> {
  if (issue.state !== 'open') return 'Esta tarea ya está cerrada.';
  if (!hasLabel(issue, APPROVED)) return 'Esta tarea todavía no está aprobada.';
  if (issue.assignees.length > 0) return 'Esta tarea ya está reservada.';
  const pending = await openDependencies(api, repo, issue);
  if (pending.length > 0) return `Antes hay que cerrar ${pending.map((n) => `#${n}`).join(', ')}.`;
  const [current] = await tasksInProgress(api, repo, login);
  if (current) return `Ya tienes reservada la #${current.number}. Termínala o libérala antes de coger otra.`;
  return null;
}

/** Libera las tareas reservadas que llevan demasiado sin avances. */
export async function releaseStale(api: Api, repo: string, now: number): Promise<number[]> {
  const issues = await api.list<Issue>(`repos/${repo}/issues?state=open&labels=${APPROVED}&assignee=*`);
  const pulls = await api.list<PullRequest>(`repos/${repo}/pulls?state=open`);
  const released: number[] = [];
  for (const issue of issues) {
    if (issue.pull_request) continue;
    const logins = issue.assignees.map((user) => user.login);
    const own = pullsForTask(pulls, issue.number, logins);
    // Si está en revisión, quien tarda es el mantenedor.
    if (own.some((pull) => !pull.draft)) continue;
    const dates = [
      ...own.map((pull) => pull.updated_at),
      ...(await activityDates(api, repo, issue.number, logins)),
    ].map((date) => Date.parse(date));
    if (dates.length === 0 || now - Math.max(...dates) < STALE_DAYS * DAY) continue;
    await api.send('DELETE', `repos/${repo}/issues/${issue.number}/assignees`, { assignees: logins });
    await api.send('POST', `repos/${repo}/issues/${issue.number}/comments`, {
      body: `Han pasado ${STALE_DAYS} días sin avances, así que la tarea vuelve a estar libre.`,
    });
    released.push(issue.number);
  }
  return released;
}

/** Fechas de asignación, comentarios y commits de quienes tienen la tarea. */
async function activityDates(api: Api, repo: string, issue: number, logins: string[]): Promise<string[]> {
  const events = await api.list<{ event: string; created_at: string }>(`repos/${repo}/issues/${issue}/events`);
  const comments = await api.list<Comment>(`repos/${repo}/issues/${issue}/comments`);
  const dates = [
    ...events.filter(({ event }) => event === 'assigned').map((event) => event.created_at),
    ...comments
      .filter((comment) => logins.includes(comment.user?.login ?? ''))
      .map((comment) => comment.created_at),
  ];
  // La rama puede estar en el repo o en el fork de cada persona, si conserva el nombre.
  const name = repo.split('/')[1];
  for (const source of new Set([repo, ...logins.map((login) => `${login}/${name}`)])) {
    const branch = await getOrNull<{ commit: { commit: { committer: { date: string } } } }>(
      api,
      `repos/${source}/branches/${encodeURIComponent(branchName(issue))}`,
    );
    if (branch) dates.push(branch.commit.commit.committer.date);
  }
  return dates;
}
