import type { Action, Evaluation } from './actions/action.ts';
import type { Config } from './config.ts';
import type { Person } from './person.ts';
import { randomFloat } from './random.ts';
import type { World } from './world.ts';

/** Por qué alguien hace lo que hace: qué opciones tenía y cuánto le atraía cada una. */
export interface Decision {
  step: number;
  chosen: string;
  /** De la que más le atraía a la que menos. */
  options: Array<Evaluation & { action: string }>;
}

/** Puntúa las acciones posibles y empieza una de las mejores. */
export function decide(person: Person, world: World, config: Config, actions: readonly Action[]): void {
  const options = actions
    .flatMap((action) => {
      const evaluation = action.evaluate(person, world, config);
      return evaluation && evaluation.score > 0 ? [{ action: action.name, ...evaluation }] : [];
    })
    .sort((a, b) => b.score - a.score);
  const chosen = choose(options, world, config);
  const action = actions.find(({ name }) => name === chosen);
  if (!action) return;
  person.decision = { step: world.step, chosen: action.name, options };
  person.activity = action.name;
  action.start(person, world, config);
}

/** Sortea entre las que se acercan a la mejor. Cuanta más puntuación, más probabilidad. */
function choose(options: Decision['options'], world: World, config: Config): string | undefined {
  const best = options[0]?.score ?? 0;
  const candidates = options.filter(({ score }) => score >= best * config.decision.closeToBest);
  let ticket = randomFloat(world.random) * candidates.reduce((sum, { score }) => sum + score, 0);
  for (const { action, score } of candidates) {
    ticket -= score;
    if (ticket < 0) return action;
  }
  return candidates[0]?.action;
}
