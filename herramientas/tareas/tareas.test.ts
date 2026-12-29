import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { attendClaims, releaseStale } from './bot.ts';
import { claimTask, type Waiting } from './claim.ts';
import { parseRemote, prepareBranch } from './git.ts';
import { type Api, ApiError, type Comment, type Issue, type PullRequest, run } from './github.ts';
import { BOT, marker, parseDependencies } from './rules.ts';

const REPO = 'pueblo/mundo';
const DAY = 24 * 60 * 60 * 1000;
const START = Date.parse('2026-01-01T00:00:00Z');

/** GitHub en memoria, con lo justo que usan la reserva y la automatización. */
class FakeGitHub {
  issues: Issue[] = [];
  comments: Comment[] = [];
  pulls: PullRequest[] = [];
  branches = new Map<string, string>();
  assignedAt = new Map<number, string>();
  now = START;
  #nextId = 1;

  addIssue(number: number, extra: Partial<Issue> = {}, labels = ['aprobada', 'nivel:facil', 'tipo:logica']): Issue {
    const issue: Issue = {
      number,
      title: `Tarea ${number}`,
      body: 'Depende de: nada',
      state: 'open',
      labels: labels.map((name) => ({ name })),
      assignees: [],
      ...extra,
    };
    this.issues.push(issue);
    return issue;
  }

  comment(issue: number, login: string, body: string): Comment {
    const comment: Comment = {
      id: this.#nextId++,
      body,
      created_at: new Date(this.now).toISOString(),
      issue_url: `https://api.github.com/repos/${REPO}/issues/${issue}`,
      user: { login, type: login === BOT ? 'Bot' : 'User' },
    };
    this.comments.push(comment);
    return comment;
  }

  assignees(number: number): string[] {
    return this.issues.find((issue) => issue.number === number)?.assignees.map((user) => user.login) ?? [];
  }

  as(login: string): Api {
    const prefix = `repos/${REPO}/`;
    const get = async (path: string): Promise<unknown> => {
      const url = new URL(path, 'https://x/');
      const route = url.pathname.slice(1);
      const branch = /^repos\/(.+)\/branches\/(.+)$/.exec(route);
      if (branch) {
        const date = this.branches.get(`${branch[1]}:${decodeURIComponent(branch[2] ?? '')}`);
        if (!date) throw new ApiError('Not Found (HTTP 404)');
        return { commit: { commit: { committer: { date } } } };
      }
      const rest = route.slice(prefix.length);
      if (rest === 'pulls') return this.pulls;
      if (rest === 'issues/comments') return this.comments;
      if (rest === 'issues') {
        const assignee = url.searchParams.get('assignee');
        return this.issues.filter(
          (issue) =>
            issue.state === 'open' &&
            issue.labels.some(({ name }) => name === 'aprobada') &&
            (!assignee ||
              (assignee === '*' ? issue.assignees.length > 0 : issue.assignees.some((u) => u.login === assignee))),
        );
      }
      const [, number, sub] = /^issues\/(\d+)(?:\/(\w+))?$/.exec(rest) ?? [];
      const issue = this.issues.find((candidate) => candidate.number === Number(number));
      if (!issue) throw new ApiError('Not Found (HTTP 404)');
      if (sub === 'comments') return this.comments.filter(({ issue_url }) => issue_url.endsWith(`/${number}`));
      if (sub === 'events') {
        const date = this.assignedAt.get(issue.number);
        return date ? [{ event: 'assigned', created_at: date }] : [];
      }
      return structuredClone(issue);
    };
    return {
      get: async <T>(path: string) => (await get(path)) as T,
      list: async <T>(path: string) => structuredClone(await get(path)) as T[],
      send: async <T>(method: string, path: string, body: unknown) => {
        const [, number, sub] = /issues\/(\d+)\/(\w+)$/.exec(path) ?? [];
        const issue = this.issues.find((candidate) => candidate.number === Number(number));
        assert.ok(issue);
        if (sub === 'comments') return this.comment(issue.number, login, (body as { body: string }).body) as T;
        const { assignees } = body as { assignees: string[] };
        issue.assignees =
          method === 'POST'
            ? [...issue.assignees, ...assignees.map((name) => ({ login: name }))]
            : issue.assignees.filter((user) => !assignees.includes(user.login));
        if (method === 'POST') this.assignedAt.set(issue.number, new Date(this.now).toISOString());
        return structuredClone(issue) as T;
      },
    };
  }

  /** Espera falsa: en cada intento se ejecuta la automatización, de una en una. */
  waiting(): Waiting {
    return { attempts: 5, intervalMs: 0, sleep: () => this.runBot() };
  }

  #queue: Promise<void> = Promise.resolve();
  runBot(): Promise<void> {
    this.#queue = this.#queue.then(() => attendClaims(this.as(BOT), REPO, this.now));
    return this.#queue;
  }
}

test('lee las dependencias de la descripción', () => {
  assert.deepEqual(parseDependencies('**Tipo:** x\n- **Depende de:** #5, #6\n- **Qué:** como la #9'), [5, 6]);
  assert.deepEqual(parseDependencies('- **Depende de:** nada'), []);
  assert.deepEqual(parseDependencies(null), []);
});

test('dos personas que piden a la vez no se quedan la misma tarea', async () => {
  const github = new FakeGitHub();
  github.addIssue(1);
  github.addIssue(2);
  const claim = (login: string) => claimTask(github.as(login), REPO, login, {}, github.waiting());
  const results = await Promise.all([claim('ana'), claim('blas')]);
  assert.deepEqual(results.map((result) => result.kind), ['claimed', 'claimed']);
  assert.deepEqual([github.assignees(1), github.assignees(2)], [['ana'], ['blas']]);
});

test('una sola ejecución atiende varias peticiones, por orden y sin repetir respuestas', async () => {
  const github = new FakeGitHub();
  github.addIssue(1);
  for (const login of ['ana', 'blas', 'carla']) github.comment(1, login, '/cojo');
  await github.runBot();
  await github.runBot();
  assert.deepEqual(github.assignees(1), ['ana']);
  assert.equal(github.comments.filter((comment) => comment.user?.login === BOT).length, 3);
});

test('respeta filtros, aprobación y dependencias', async () => {
  const github = new FakeGitHub();
  github.addIssue(1, {}, ['nivel:facil']);
  github.addIssue(2, { assignees: [{ login: 'otra' }] });
  github.addIssue(3, { body: '- **Depende de:** #2' });
  github.addIssue(4, {}, ['aprobada', 'nivel:media', 'tipo:logica']);
  github.addIssue(5, {}, ['aprobada', 'nivel:facil', 'tipo:arte']);
  github.addIssue(6);
  const filters = { level: 'facil', type: 'logica' };
  const result = await claimTask(github.as('ana'), REPO, 'ana', filters, github.waiting());
  assert.ok(result.kind === 'claimed');
  assert.equal(result.issue.number, 6);
});

test('la automatización rechaza lo que no se puede coger aunque se pida a mano', async () => {
  const github = new FakeGitHub();
  github.addIssue(1, {}, []);
  github.addIssue(2, { state: 'closed' });
  github.addIssue(3, { body: 'Depende de: #4' });
  github.addIssue(4);
  github.addIssue(5);
  for (const number of [1, 2, 3, 4, 5]) github.comment(number, 'ana', '/cojo');
  await github.runBot();
  assert.deepEqual([1, 2, 3, 4, 5].map((n) => github.assignees(n)), [[], [], [], ['ana'], []]);
});

test('se puede coger otra cuando la anterior está en revisión, no si es un borrador', async () => {
  const github = new FakeGitHub();
  github.addIssue(1, { assignees: [{ login: 'ana' }] });
  github.addIssue(2);
  const pull = { draft: true, updated_at: '', user: { login: 'ana' }, head: { ref: 'tarea/1' } };
  github.pulls = [pull];
  const claim = () => claimTask(github.as('ana'), REPO, 'ana', {}, github.waiting());
  assert.equal((await claim()).kind, 'resumed');
  pull.draft = false;
  const result = await claim();
  assert.ok(result.kind === 'claimed');
  assert.equal(result.issue.number, 2);
});

test('el texto de los comentarios solo cuenta si la primera línea es exactamente /cojo', async () => {
  const github = new FakeGitHub();
  github.addIssue(1);
  github.comment(1, 'mala', '/cojo; rm -rf /');
  github.comment(1, 'mala', '/cojo $(curl x)');
  await github.runBot();
  assert.deepEqual(github.assignees(1), []);
  assert.equal(github.comments.length, 2);
});

test('acepta la firma que algunas herramientas añaden al comentario', async () => {
  const github = new FakeGitHub();
  github.addIssue(1);
  github.comment(1, 'ana', '/cojo\r\n\r\n---\r\n_Hecho con una IA_');
  await github.runBot();
  assert.deepEqual(github.assignees(1), ['ana']);
});

test('nadie puede hacerse pasar por la automatización', async () => {
  const github = new FakeGitHub();
  github.addIssue(1);
  const claim = github.comment(1, 'ana', '/cojo');
  github.comment(1, 'mala', marker(claim.id, 'rechazada'));
  await github.runBot();
  assert.deepEqual(github.assignees(1), ['ana']);
});

test('avisa si la automatización no contesta', async () => {
  const github = new FakeGitHub();
  github.addIssue(1);
  const waiting = { attempts: 2, intervalMs: 0, sleep: async () => {} };
  assert.equal((await claimTask(github.as('ana'), REPO, 'ana', {}, waiting)).kind, 'timeout');
});

test('libera a los 7 días sin avances', async () => {
  const github = new FakeGitHub();
  const old = new Date(START).toISOString();
  const recent = new Date(START + 5 * DAY).toISOString();
  for (const number of [1, 2, 3, 4, 5]) {
    github.addIssue(number, { assignees: [{ login: 'ana' }] });
    github.assignedAt.set(number, old);
  }
  github.branches.set('ana/mundo:tarea/2', recent); // commits en su fork
  github.pulls = [{ draft: false, updated_at: old, user: { login: 'ana' }, head: { ref: 'tarea/3' } }];
  github.now = START + 5 * DAY;
  github.comment(4, 'ana', 'Sigo con ello');
  github.comment(5, 'otra', '¿Cómo va?'); // no es un avance de quien la tiene
  const release = (now: number) => releaseStale(github.as(BOT), REPO, now);
  assert.deepEqual(await release(START + 6 * DAY), []);
  assert.deepEqual(await release(START + 8 * DAY), [1, 5]);
  assert.deepEqual(github.assignees(1), []);
});

test('entiende las direcciones de los remotos', () => {
  for (const url of [
    'https://github.com/pueblo/mundo.git',
    'https://github.com/pueblo/mundo',
    'git@github.com:pueblo/mundo.git',
    'ssh://git@github.com/pueblo/mundo.git\n',
  ]) {
    assert.equal(parseRemote(url), REPO);
  }
});

test('desde un fork, la rama sale del main original', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'tareas-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const upstream = join(root, 'pueblo/mundo');
  const fork = join(root, 'ana/mundo');
  const clone = join(root, 'local');
  const git = (cwd: string, ...args: string[]) =>
    run('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args]);
  await run('git', ['init', '-q', '-b', 'main', upstream]);
  await git(upstream, 'commit', '-q', '--allow-empty', '-m', 'uno');
  await run('git', ['clone', '-q', '--bare', upstream, fork]);
  await git(upstream, 'commit', '-q', '--allow-empty', '-m', 'dos');
  await run('git', ['clone', '-q', fork, clone]);
  await git(clone, 'remote', 'add', 'upstream', upstream);

  await prepareBranch(REPO, 7, clone);
  assert.equal((await git(clone, 'branch', '--show-current')).trim(), 'tarea/7');
  assert.equal((await git(clone, 'log', '-1', '--format=%s')).trim(), 'dos');

  // Otra sesión, en otro ordenador, sigue con lo que ya estaba subido.
  await git(clone, 'commit', '-q', '--allow-empty', '-m', 'avance');
  await git(clone, 'push', '-q', 'origin', 'tarea/7');
  const second = join(root, 'segundo');
  await run('git', ['clone', '-q', fork, second]);
  await prepareBranch(REPO, 7, second);
  assert.equal((await git(second, 'log', '-1', '--format=%s')).trim(), 'avance');
});

test('las automatizaciones no meten datos de eventos en ningún comando', () => {
  const workflow = readFileSync(join(import.meta.dirname, '../../.github/workflows/tareas.yml'), 'utf8');
  const commands = workflow.split('\n').filter((line) => /\brun:/.test(line));
  assert.equal(commands.length, 2);
  for (const command of commands) assert.doesNotMatch(command, /\$\{\{/);
});

test('un programa que no lee su entrada no provoca un error', async () => {
  const input = 'x'.repeat(4 * 1024 * 1024);
  assert.equal(await run(process.execPath, ['-e', 'process.stdin.destroy(); console.log("bien")'], input), 'bien\n');
});
