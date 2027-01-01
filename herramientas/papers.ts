import { STEPS_PER_DAY, STEPS_PER_YEAR } from '../sim/clock.ts';
import type { WorldEvent } from '../sim/events.ts';
import type { DeadPerson, Person } from '../sim/person.ts';
import type { World } from '../sim/world.ts';
import { type Paper, PAPER_VERSION, type Story } from '../web/paper.ts';
import { peopleRefs, toNews } from './people.ts';
import { NEWS_INTEREST } from './record.ts';

const STORIES = 6;
/** Para que un año de muchas bodas no llene el periódico. */
const SAME_TYPE = 2;

/** Todos los números del periódico hasta el último año completo. Se rehacen siempre igual a partir del registro. */
export function papers(world: World): Paper[] {
  const years = Math.floor(world.step / STEPS_PER_YEAR);
  const refs = peopleRefs(world);
  const everyone: Array<Person | DeadPerson> = [...world.people, ...world.dead];
  const byId = new Map(everyone.map((person) => [person.id, person]));
  const turns = new Map<string, number>();
  const history = new Facts(byId);
  const byYear = Array.from({ length: years }, (): Story[] => []);
  const figures = Array.from({ length: years }, () => ({ population: 0, births: 0, deaths: 0, couples: 0 }));

  const arrivals = new Map<number, number>();
  const interests = new Map<number, number>();
  for (const event of world.events) {
    const facts = history.next(event);
    if (event.type === 'strangers') for (const id of event.people) arrivals.set(id, event.step);
    const year = Math.floor(event.step / STEPS_PER_YEAR);
    const count = figures[year];
    if (count) {
      if (event.type === 'birth') count.births++;
      if (event.type === 'death') count.deaths++;
      if (event.type === 'couple') count.couples++;
    }
    if (event.interest < NEWS_INTEREST) continue;
    interests.set(event.id, event.interest);
    byYear[year]?.push({ ...toNews(world, event, refs), event: event.id, turn: 0, facts });
  }

  return byYear.map((candidates, i) => {
    const publishedAt = (i + 1) * STEPS_PER_YEAR;
    const perType = new Map<string, number>();
    const stories = candidates
      .sort((a, b) => (interests.get(b.event) ?? 0) - (interests.get(a.event) ?? 0) || a.event - b.event)
      .filter(({ type }) => {
        perType.set(type, (perType.get(type) ?? 0) + 1);
        return (perType.get(type) ?? 0) <= SAME_TYPE;
      })
      .slice(0, STORIES);
    for (const story of stories) {
      story.turn = turns.get(story.type) ?? 0;
      turns.set(story.type, story.turn + 1);
      // Los motes de después no cambian lo ya publicado.
      story.people = story.people.map(({ id, sex, nickname }) =>
        nickname && nickname.since <= publishedAt ? { id, sex, nickname } : { id, sex },
      );
    }
    const alive = everyone.filter((p) => (arrivals.get(p.id) ?? p.bornAt) < publishedAt && !('diedAt' in p && p.diedAt < publishedAt));
    const count = figures[i] ?? { births: 0, deaths: 0, couples: 0 };
    return { version: PAPER_VERSION, year: i + 1, publishedAt, stories, figures: { ...count, population: alive.length } };
  });
}

/** Recorre el registro por orden y saca los datos que rodean a cada suceso. */
class Facts {
  readonly #byId: ReadonlyMap<number, Person>;
  readonly #children = new Map<number, number>();
  readonly #coupledAt = new Map<string, number>();
  readonly #bondedAt = new Map<string, number>();
  #births = 0;
  #deaths = 0;
  #huts = 0;
  #hunts = 0;

  constructor(byId: ReadonlyMap<number, Person>) {
    this.#byId = byId;
  }

  next({ type, people, step }: WorldEvent): Record<string, number> {
    const [a = 0, b = 0, c = 0] = people;
    const age = (id: number) => Math.floor((step - (this.#byId.get(id)?.bornAt ?? step)) / STEPS_PER_YEAR);
    const pair = [a, b].sort((x, y) => x - y).join('-');
    const since = (times: Map<string, number>, key: string): Record<string, number> => {
      const start = times.get(key);
      return start === undefined ? {} : { days: Math.floor((step - start) / STEPS_PER_DAY) };
    };
    switch (type) {
      case 'arrival':
        return { count: people.length };
      case 'birth':
        for (const parent of [b, c]) this.#children.set(parent, (this.#children.get(parent) ?? 0) + 1);
        return { order: ++this.#births, sibling: this.#children.get(b) ?? 1, motherAge: age(b), fatherAge: age(c) };
      case 'death':
        return { order: ++this.#deaths, age: age(a), children: this.#children.get(a) ?? 0 };
      case 'hut':
        return { order: ++this.#huts };
      case 'hunt':
        return { order: ++this.#hunts, eaters: people.length };
      case 'couple':
        this.#coupledAt.set(pair, step);
        return { ageA: age(a), ageB: age(b) };
      case 'separation':
        return since(this.#coupledAt, pair);
      case 'friendship':
      case 'enmity':
        this.#bondedAt.set(`${a}>${b}`, step);
        return {};
      case 'falling-out':
      case 'reconciliation':
        return since(this.#bondedAt, `${a}>${b}`);
      default:
        return {};
    }
  }
}
