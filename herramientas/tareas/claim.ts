import { type Api, type Comment, type Issue } from './github.ts';
import {
  APPROVED,
  BOT,
  CLAIM,
  hasLabel,
  isAssignedTo,
  openDependencies,
  type Outcome,
  parseMarker,
  tasksInProgress,
} from './rules.ts';

export interface Filters {
  level?: string | undefined;
  type?: string | undefined;
}

export interface Waiting {
  sleep(ms: number): Promise<void>;
  attempts: number;
  intervalMs: number;
}

export type ClaimResult =
  | { kind: 'claimed' | 'resumed'; issue: Issue }
  | { kind: 'none' }
  | { kind: 'timeout'; issue: Issue };

/** Reserva la primera tarea libre que cumpla los filtros. Si alguien se adelanta, prueba con la siguiente. */
export async function claimTask(
  api: Api,
  repo: string,
  login: string,
  filters: Filters,
  waiting: Waiting,
): Promise<ClaimResult> {
  const [current] = await tasksInProgress(api, repo, login);
  if (current) return { kind: 'resumed', issue: current };

  const labels = [
    APPROVED,
    ...(filters.level ? [`nivel:${filters.level}`] : []),
    ...(filters.type ? [`tipo:${filters.type}`] : []),
  ];
  const issues = (await api.list<Issue>(`repos/${repo}/issues?state=open&labels=${APPROVED}`))
    .filter((issue) => !issue.pull_request && issue.assignees.length === 0)
    .filter((issue) => labels.every((label) => hasLabel(issue, label)))
    .sort((a, b) => a.number - b.number);

  for (const issue of issues) {
    if ((await openDependencies(api, repo, issue)).length > 0) continue;
    const comment = await api.send<Comment>('POST', `repos/${repo}/issues/${issue.number}/comments`, {
      body: CLAIM,
    });
    const outcome = await waitForAnswer(api, repo, issue.number, login, comment, waiting);
    if (outcome === 'asignada') return { kind: 'claimed', issue };
    if (outcome === null) return { kind: 'timeout', issue };
  }
  return { kind: 'none' };
}

async function waitForAnswer(
  api: Api,
  repo: string,
  issue: number,
  login: string,
  claim: Comment,
  { sleep, attempts, intervalMs }: Waiting,
): Promise<Outcome | null> {
  for (let attempt = 0; attempt < attempts; attempt++) {
    await sleep(intervalMs);
    const comments = await api.list<Comment>(
      `repos/${repo}/issues/${issue}/comments?since=${claim.created_at}`,
    );
    for (const comment of comments) {
      const answer = comment.user?.login === BOT ? parseMarker(comment.body) : null;
      if (answer?.commentId !== claim.id) continue;
      if (answer.outcome === 'rechazada') return 'rechazada';
      const fresh = await api.get<Issue>(`repos/${repo}/issues/${issue}`);
      if (isAssignedTo(fresh, login)) return 'asignada';
    }
  }
  return null;
}
