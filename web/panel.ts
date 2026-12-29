import { cardLines, CARD_TEXTS, listNames } from './card.ts';
import { fetchJson } from './days.ts';
import { element } from './dom.ts';
import { describe } from './news.ts';
import { lifeAt, parsePerson, personFile, type PersonFile, type PersonRef } from './person.ts';
import { clockAtStep, doingAt, type Recording } from './recording.ts';
import { type Language, TEXTS } from './texts.ts';

/** Convierte en enlaces a su ficha los números de habitante de una frase. */
export function linkPeople(text: string): DocumentFragment {
  const fragment = document.createDocumentFragment();
  for (const part of text.split(/(\d+)/)) {
    if (/^\d+$/.test(part)) {
      const link = document.createElement('a');
      link.href = `#${part}`;
      link.textContent = part;
      fragment.append(link);
    } else if (part) fragment.append(part);
  }
  return fragment;
}

/** La ficha abierta. Solo escribe en la página cuando algo cambia. */
export class CardPanel {
  selected: number | null = null;
  readonly #root = element('card', HTMLElement);
  readonly #scrollTop = () => (this.#root.scrollTop = 0);
  #files = new Map<number, PersonFile | 'missing'>();
  #shown = '';

  select(id: number | null): void {
    if (id !== this.selected) this.#scrollTop();
    this.selected = id;
    this.#shown = '';
    this.#root.hidden = true;
    if (id === null) return;
    // En el móvil no caben a la vez la lista de sucesos y la ficha.
    if (innerWidth <= 720) element('news-box', HTMLDetailsElement).open = false;
    if (!this.#files.has(id)) void this.#load(id);
  }

  /** Vuelve a pedir la ficha abierta: puede haber sucesos nuevos. */
  refresh(): void {
    const { selected } = this;
    const current = selected === null ? undefined : this.#files.get(selected);
    this.#files.clear();
    if (selected === null) return;
    if (current) this.#files.set(selected, current);
    void this.#load(selected);
  }

  async #load(id: number): Promise<void> {
    try {
      this.#files.set(id, parsePerson(await fetchJson(personFile(id), 'No hay ficha')));
    } catch {
      if (!this.#files.has(id)) this.#files.set(id, 'missing');
    }
    this.#shown = '';
  }

  update(recording: Recording, step: number, time: number, language: Language): void {
    if (this.selected === null) return;
    const person = this.#files.get(this.selected);
    if (!person) return;
    const life = person === 'missing' ? null : lifeAt(person, step);
    if (person === 'missing' || !life) {
      this.#write(`missing${language}`, () => this.#renderMissing(language));
      return;
    }

    const doing = doingAt(recording, person.id, time);
    const other = recording.people.find(({ id }) => id === doing?.other) ?? null;
    const { minutesPerStep, daysPerYear } = recording.time;
    const lines = cardLines(person, life, doing, other, step, (daysPerYear * 24 * 60) / minutesPerStep, language);
    this.#write([language, person.id, life.events.length, ...Object.values(lines)].join('|'), () => {
      const texts = TEXTS[language];
      element('card-name', HTMLElement).textContent = lines.name;
      element('card-age', HTMLElement).textContent = lines.age;
      element('card-character', HTMLElement).textContent = lines.character;
      const doingLine = element('card-doing', HTMLElement);
      doingLine.replaceChildren(linkPeople(lines.doing ?? ''));
      if (lines.why) {
        const why = document.createElement('small');
        why.textContent = lines.why;
        doingLine.append(why);
      }
      const one = (ref: PersonRef | null) => (ref ? [ref] : []);
      const groups: Array<[string, PersonRef[]]> = [
        [texts.partner, one(life.partner)],
        [texts.mother, one(person.mother)],
        [texts.father, one(person.father)],
        [texts.children, life.children],
        [texts.friends, life.friends],
        [texts.enemies, life.enemies],
      ];
      element('card-people', HTMLElement).replaceChildren(
        ...groups.flatMap(([label, people]) => {
          if (people.length === 0) return [];
          const term = document.createElement('dt');
          term.textContent = label;
          const value = document.createElement('dd');
          const names = people.map(({ id, sex }) => CARD_TEXTS[language].name(id, sex));
          // Que el número no se quede solo al cambiar de línea.
          value.append(linkPeople(listNames(names).replace(/ (?=\d)/g, '\u00a0')));
          return [term, value];
        }),
      );
      element('card-life', HTMLElement).replaceChildren(
        ...life.events.flatMap((event) => {
          const text = describe(event, language);
          if (text === null) return [];
          const { year, day } = clockAtStep(recording, event.step);
          const row = document.createElement('li');
          const when = document.createElement('small');
          when.textContent = texts.date(year, day);
          row.append(when, linkPeople(text));
          return [row];
        }),
      );
    });
  }

  #write(key: string, render: () => void): void {
    if (key === this.#shown) return;
    this.#shown = key;
    render();
    this.#root.dataset['missing'] = String(key.startsWith('missing'));
    this.#root.hidden = false;
  }

  #renderMissing(language: Language): void {
    element('card-name', HTMLElement).textContent = String(this.selected);
    element('card-age', HTMLElement).textContent = TEXTS[language].notFound;
    for (const id of ['card-doing', 'card-character', 'card-people', 'card-life']) element(id, HTMLElement).replaceChildren();
  }
}
