import { fetchJson } from './days.ts';
import { element } from './dom.ts';
import { linkPeople } from './panel.ts';
import { writeArticle } from './paper-texts.ts';
import { latestPaper, type Paper, paperFile, parsePaper, type Story } from './paper.ts';
import { clockAtStep, type Recording } from './recording.ts';
import { infantSprite, personSprite } from './sprites.ts';
import { type Language, TEXTS } from './texts.ts';

const ELDER_AGE = 60;

/** Lo que el periódico necesita saber del momento que se está viendo. */
export interface Moment {
  recording: Recording;
  step: number;
  stepsPerYear: number;
  language: Language;
  /** Si un paso se puede ver en el mapa. */
  visible(step: number): boolean;
}

/** Dirección de un número o de una de sus noticias. */
export const paperAddress = (year: number, event?: number) => `#numero-${year}${event === undefined ? '' : `-${event}`}`;

export function parsePaperAddress(hash: string): { year: number; event: number | null } | null {
  const [, year, event] = /^#numero-(\d+)(?:-(\d+))?$/.exec(hash) ?? [];
  return year === undefined ? null : { year: Number(year), event: event === undefined ? null : Number(event) };
}

export class Newspaper {
  readonly #dialog = element('paper', HTMLDialogElement);
  readonly #content = element('paper-content', HTMLElement);
  readonly #papers = new Map<number, Paper>();
  readonly #moment: () => Moment;
  readonly #goTo: (step: number) => void;
  #open: { year: number; event: number | null } | null = null;

  constructor(moment: () => Moment, goTo: (step: number) => void, onClose: () => void) {
    this.#moment = moment;
    this.#goTo = goTo;
    element('paper-close', HTMLButtonElement).addEventListener('click', () => this.#dialog.close());
    this.#dialog.addEventListener('close', () => {
      // Si se cierra porque la dirección ya es otra, no hay nada que avisar.
      if (this.#open) onClose();
      this.#open = null;
    });
  }

  close(): void {
    this.#open = null;
    if (this.#dialog.open) this.#dialog.close();
  }

  async show(year: number, event: number | null): Promise<void> {
    const wanted = { year, event };
    this.#open = wanted;
    if (!this.#dialog.open) this.#dialog.showModal();
    const { step, stepsPerYear, language } = this.#moment();
    this.#content.replaceChildren(paragraph(TEXTS[language].loading));
    this.#dialog.scrollTop = 0;
    let paper: Paper | null = null;
    if (year >= 1 && year <= latestPaper(step, stepsPerYear)) {
      try {
        paper = this.#papers.get(year) ?? parsePaper(await fetchJson(paperFile(year), 'No hay periódico'));
        this.#papers.set(year, paper);
      } catch {
        // Se cuenta igual que si no existiera.
      }
    }
    if (this.#open !== wanted) return;
    if (paper) this.#render(paper, event);
    else this.#content.replaceChildren(paragraph(TEXTS[this.#moment().language].noPaper));
  }

  #render(paper: Paper, event: number | null): void {
    const { language, step, stepsPerYear } = this.#moment();
    const texts = TEXTS[language];
    const { population, births, deaths, couples } = paper.figures;

    const title = document.createElement('h2');
    title.id = 'paper-title';
    title.textContent = texts.paperName;
    const issue = paragraph(texts.issue(paper.year));
    issue.className = 'issue';
    const figures = paragraph(texts.figures(population, births, deaths, couples));
    figures.className = 'figures';

    const stories = document.createElement('div');
    stories.className = 'stories';
    for (const story of paper.stories) {
      const article = this.#story(paper, story);
      if (article) stories.append(article);
    }
    if (!stories.childElementCount) stories.append(paragraph(texts.quietYear));

    const others = document.createElement('nav');
    if (paper.year > 1) others.append(link(paperAddress(paper.year - 1), texts.previousPaper));
    if (paper.year < latestPaper(step, stepsPerYear)) others.append(link(paperAddress(paper.year + 1), texts.nextPaper));

    this.#content.replaceChildren(title, issue, stories, figures, others);
    if (event !== null) document.getElementById(`story-${event}`)?.scrollIntoView({ block: 'center' });
  }

  #story(paper: Paper, story: Story): HTMLElement | null {
    const { recording, language, visible } = this.#moment();
    const text = writeArticle(story, language);
    if (!text) return null;
    const article = document.createElement('article');
    article.id = `story-${story.event}`;

    const portraits = document.createElement('div');
    portraits.className = 'portraits';
    portraits.append(...portraitsOf(story));
    if (portraits.childElementCount) article.append(portraits);

    const headline = document.createElement('h3');
    headline.append(linkStory(text.headline, story));
    const body = document.createElement('p');
    body.append(linkStory(text.body, story));
    const { day } = clockAtStep(recording, story.step);
    const foot = document.createElement('footer');
    foot.append(link(paperAddress(paper.year, story.event), TEXTS[language].day(day)));
    if (visible(story.step)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = TEXTS[language].watch;
      button.addEventListener('click', () => {
        this.#dialog.close();
        this.#goTo(story.step);
      });
      foot.append(button);
    }
    article.append(headline, body, foot);
    return article;
  }
}

/** Enlaza a su ficha a los protagonistas. Los demás números de la frase son edades o cantidades. */
function linkStory(text: string, story: Story): DocumentFragment {
  const fragment = document.createDocumentFragment();
  const names = story.people.map(({ id }) => id).join('|');
  if (!names) {
    fragment.append(text);
    return fragment;
  }
  // El nombre siempre va precedido de su artículo o de "no.".
  for (const part of text.split(new RegExp(`((?:\\b(?:el|la|del|al)|\\bno\\.) (?:${names})\\b(?! años))`, 'gi'))) {
    fragment.append(/^(?:el|la|del|al|no\.) \d+$/i.test(part) ? linkPeople(part) : part);
  }
  return fragment;
}

function portraitsOf({ type, people, facts }: Story): HTMLCanvasElement[] {
  return people.slice(0, type === 'birth' ? 3 : 2).map(({ id, sex }, i) => {
    const age = [facts['age'] ?? facts['ageA'] ?? 0, facts['ageB'] ?? 0][i] ?? 0;
    const source = type === 'birth' && i === 0 ? infantSprite(id) : personSprite(id, sex, 0, age >= ELDER_AGE);
    // Se copia: el mismo dibujo se usa en el mapa.
    const canvas = document.createElement('canvas');
    canvas.width = source.width;
    canvas.height = source.height;
    canvas.style.width = `${source.width * 4}px`;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.getContext('2d')?.drawImage(source, 0, 0);
    return canvas;
  });
}

function paragraph(text: string): HTMLParagraphElement {
  const element = document.createElement('p');
  element.textContent = text;
  return element;
}

function link(address: string, text: string): HTMLAnchorElement {
  const anchor = document.createElement('a');
  anchor.href = address;
  anchor.textContent = text;
  return anchor;
}
