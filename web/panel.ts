import { cardLines, listNames } from './card.ts';
import { fetchJson } from './days.ts';
import { element } from './dom.ts';
import { nameOf, splitNames } from './names.ts';
import { describe } from './news.ts';
import { lifeAt, parsePerson, personFile, type PersonFile, type PersonRef } from './person.ts';
import { clockAtStep, doingAt, type Recording } from './recording.ts';
import { type Language, TEXTS } from './texts.ts';

/** Pone en la página una frase con los nombres enlazados a su ficha. */
export function linkPeople(text: string): DocumentFragment {
  const fragment = document.createDocumentFragment();
  for (const { text: part, id } of splitNames(text)) {
    if (id === null) {
      fragment.append(part);
      continue;
    }
    const link = document.createElement('a');
    link.href = `#${id}`;
    // Que el número no se quede solo al cambiar de línea.
    link.textContent = part.replace(/ (?=\d)/g, '\u00a0');
    fragment.append(link);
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
      element('card-age', HTMLElement).textContent = lines.number ? `${lines.number} · ${lines.age}` : lines.age;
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
          value.append(linkPeople(listNames(people.map((ref) => nameOf(ref, step, language)))));
          return [term, value];
        }),
      );
      element('card-life', HTMLElement).replaceChildren(
        ...life.events.flatMap((event) => {
          const text = describe(event, language, step);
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
