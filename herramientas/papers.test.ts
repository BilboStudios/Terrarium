import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STEPS_PER_YEAR } from '../sim/clock.ts';
import { DEFAULT_CONFIG } from '../sim/config.ts';
import { ageInYears } from '../sim/person.ts';
import { advance, createWorld } from '../sim/world.ts';
import type { Story } from '../web/paper.ts';
import { plain } from '../web/names.ts';
import { ARTICLES, writeArticle } from '../web/paper-texts.ts';
import { papers } from './papers.ts';

const LANGUAGES = ['es', 'en'] as const;
const world = createWorld(1, DEFAULT_CONFIG);
advance(world, DEFAULT_CONFIG, 40 * STEPS_PER_YEAR + 500);
const issues = papers(world);
const publishedAt = new Map(issues.flatMap((paper) => paper.stories.map((story) => [story, paper.publishedAt])));
const stories = issues.flatMap((paper) => paper.stories);

test('sale un número por cada año completo, siempre igual', () => {
  assert.deepEqual(issues.map(({ year }) => year), Array.from({ length: 40 }, (_, i) => i + 1));
  const earlier = createWorld(1, DEFAULT_CONFIG);
  advance(earlier, DEFAULT_CONFIG, 10 * STEPS_PER_YEAR);
  assert.deepEqual(papers(earlier), issues.slice(0, 10), 'lo ya publicado no cambia al pasar el tiempo');
});

test('cada noticia sale de un suceso de ese año y sus datos son ciertos', () => {
  const everyone = new Map([...world.people, ...world.dead].map((person) => [person.id, person]));
  for (const { year, publishedAt, stories: ofYear } of issues) {
    for (const story of ofYear) {
      const event = world.events[story.event - 1];
      assert.ok(event && event.type === story.type && event.step === story.step);
      assert.ok(story.step < publishedAt && story.step >= publishedAt - STEPS_PER_YEAR, `año ${year}`);
      const [a, b] = event.people.map((id) => everyone.get(id));
      if (story.type === 'death' && a) {
        assert.equal(story.facts['age'], ageInYears(a, event.step));
        const children = [...everyone.values()].filter((p) => [p.mother, p.father].includes(a.id) && p.bornAt <= event.step);
        assert.equal(story.facts['children'], children.length);
      }
      if (story.type === 'couple' && a && b) {
        assert.deepEqual([story.facts['ageA'], story.facts['ageB']], [ageInYears(a, event.step), ageInYears(b, event.step)]);
      }
      if (story.type === 'enmity' && event.cause !== null) {
        const won = world.events[event.cause - 1]?.people[0] === event.people[0];
        assert.equal(story.cause, won ? 'won-dispute' : 'dispute');
      }
    }
  }
  const last = issues.at(-1);
  const arrivals = new Map(world.events.flatMap(({ type, people, step }) => (type === 'strangers' ? people.map((id) => [id, step] as const) : [])));
  const alive = [...everyone.values()].filter((p) => (arrivals.get(p.id) ?? p.bornAt) < (last?.publishedAt ?? 0) && !('diedAt' in p && Number(p.diedAt) < (last?.publishedAt ?? 0)));
  assert.equal(last?.figures.population, alive.length);
});

test('ningún número de una noticia es inventado', () => {
  for (const story of stories) {
    const { facts, people } = story;
    const known = new Set([...people.map(({ id }) => id), ...Object.values(facts), (facts['ageA'] ?? 0) + (facts['ageB'] ?? 0)]);
    for (const language of LANGUAGES) {
      const article = writeArticle(story, language, publishedAt.get(story) ?? 0);
      assert.ok(article);
      const text = plain(`${article.headline} ${article.body}`);
      for (const number of text.match(/\d+/g) ?? []) assert.ok(known.has(Number(number)), `${number} en: ${text}`);
      assert.doesNotMatch(text, /undefined|NaN|null|\b(de|a) el \d/i);
    }
  }
});

test('las plantillas no se repiten seguidas y existen en los dos idiomas', () => {
  assert.deepEqual(Object.keys(ARTICLES.es), Object.keys(ARTICLES.en));
  for (const [type, templates] of Object.entries(ARTICLES.es)) {
    assert.equal(templates.length, ARTICLES.en[type]?.length);
    const turns = stories.filter((story) => story.type === type).map(({ turn }) => turn % templates.length);
    if (templates.length > 1) turns.forEach((turn, i) => assert.notEqual(turn, turns[i - 1], type));
  }
  const empty: Story = { event: 1, step: 0, type: 'nuevo', cause: null, people: [], turn: 0, facts: {} };
  assert.equal(writeArticle(empty, 'es', 0), null);
});
