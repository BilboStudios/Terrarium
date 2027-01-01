import { Account, type NewGuest, type OwnGuest, type Traits } from './account.ts';
import { type Backend, BackendError } from './backend.ts';
import { fetchJson } from './days.ts';
import { element } from './dom.ts';
import { googleButton } from './google.ts';
import { type GuestState, guestState, GUESTS_FILE, parseGuests } from './guests.ts';
import type { Look } from './person.ts';
import { CLOTHES, HAIRS, personSprite, SKINS } from './sprites.ts';
import { type Language, TEXTS } from './texts.ts';

const TRAITS = ['sociability', 'generosity', 'courage', 'temper'] as const satisfies ReadonlyArray<keyof Traits>;
const HOUR_MS = 60 * 60 * 1000;
const pick = (count: number) => Math.floor(Math.random() * count);

/** La ventana desde la que se manda un personaje y se sabe de él. */
export class GuestPanel {
  readonly #dialog = element('guest', HTMLDialogElement);
  readonly #content = element('guest-content', HTMLElement);
  readonly #backend: Backend;
  readonly #account: Account;
  readonly #language: () => Language;
  readonly #watch: (person: number) => void;
  /** Cambia cada vez que se pinta algo, para descartar respuestas que llegan tarde. */
  #turn = 0;

  constructor(backend: Backend, language: () => Language, watch: (person: number) => void) {
    this.#backend = backend;
    this.#account = new Account(backend, storage());
    this.#language = language;
    this.#watch = watch;
    const open = element('guest-open', HTMLButtonElement);
    open.hidden = false;
    open.addEventListener('click', () => {
      this.#dialog.showModal();
      void this.#refresh();
    });
    element('guest-close', HTMLButtonElement).addEventListener('click', () => this.#dialog.close());
    this.#dialog.addEventListener('close', () => this.#turn++);
  }

  get #texts() {
    return TEXTS[this.#language()].guest;
  }

  #show(...nodes: Array<Node | string>): number {
    const title = make('h2', this.#texts.title);
    title.id = 'guest-title';
    this.#content.replaceChildren(title, ...nodes);
    this.#dialog.scrollTop = 0;
    return ++this.#turn;
  }

  async #refresh(): Promise<void> {
    if (!this.#account.signedIn) return this.#showSignIn();
    const turn = this.#show(make('p', this.#texts.loading));
    try {
      const guest = await this.#account.guest();
      const state = guest && guestState(parseGuests(await fetchJson(GUESTS_FILE, 'No hay lista de personajes')), guest.id, Date.now());
      if (turn !== this.#turn) return;
      if (guest && state) this.#showGuest(guest, state);
      else this.#showForm();
    } catch (error) {
      if (turn === this.#turn) this.#fail(error);
    }
  }

  #fail(error: unknown): void {
    console.error(error);
    if (!this.#account.signedIn) return this.#showSignIn(this.#texts.expired);
    this.#show(alertLine(this.#texts.failed), button(this.#texts.retry, () => void this.#refresh()), this.#accountLinks());
  }

  #showSignIn(notice?: string): void {
    const texts = this.#texts;
    const place = make('div', '');
    place.className = 'google';
    const turn = this.#show(...(notice ? [alertLine(notice)] : []), ...texts.pitch.map((line) => make('p', line)), place, this.#privacyLine());
    googleButton(place, this.#backend.googleClientId, this.#language(), async (idToken, nonce) => {
      const waiting = this.#show(make('p', texts.loading));
      try {
        await this.#account.signIn(idToken, nonce);
        if (waiting === this.#turn) await this.#refresh();
      } catch (error) {
        console.error(error);
        if (waiting === this.#turn) this.#showSignIn(texts.signInFailed);
      }
    }).catch((error: unknown) => {
      console.error(error);
      if (turn === this.#turn) place.replaceChildren(alertLine(texts.googleBlocked));
    });
  }

  #showGuest({ sex, look }: OwnGuest, state: GuestState): void {
    const texts = this.#texts;
    const portrait = make('div', '');
    portrait.className = 'portraits';
    portrait.append(drawing(sex, look));
    const nodes: Node[] = [portrait];
    if (state.kind === 'alive' || state.kind === 'dead') {
      const { person, kind } = state;
      nodes.push(make('p', texts[kind](person, sex)));
      nodes.push(
        button(kind === 'alive' ? texts.watch : texts.remember, () => {
          this.#dialog.close();
          this.#watch(person);
        }),
      );
      if (kind === 'dead') nodes.push(button(texts.another, () => this.#showForm()));
    } else {
      const text =
        state.kind === 'coming'
          ? texts.coming(Math.max(1, Math.round((state.arrivesAt - Date.now()) / HOUR_MS)))
          : state.kind === 'waiting'
            ? texts.waiting(state.ahead)
            : texts.sent;
      nodes.push(make('p', text));
    }
    this.#show(...nodes, this.#accountLinks());
  }

  #showForm(): void {
    const texts = this.#texts;
    const guest: NewGuest = {
      sex: pick(2) ? 'female' : 'male',
      look: { skin: pick(SKINS.length), hair: pick(HAIRS.length), clothes: pick(CLOTHES.length) },
      traits: { sociability: 50, generosity: 50, courage: 50, temper: 50 },
    };
    const portrait = make('div', '');
    portrait.className = 'portraits';
    const redraw = () => portrait.replaceChildren(drawing(guest.sex, guest.look));
    redraw();

    const form = document.createElement('form');
    const sexes = (['female', 'male'] as const).map((value) => ({ value, label: texts[value], color: null }));
    form.append(
      portrait,
      choices('sex', texts.sex, sexes, guest.sex, (value) => {
        guest.sex = value;
        redraw();
      }),
    );
    const palettes: Array<[keyof Look, readonly string[]]> = [
      ['skin', SKINS],
      ['hair', HAIRS],
      ['clothes', CLOTHES.map(([color]) => color)],
    ];
    for (const [part, colors] of palettes) {
      const options = colors.map((color, value) => ({ value, label: `${texts[part]} ${value + 1}`, color }));
      form.append(
        choices(part, texts[part], options, guest.look[part], (value) => {
          guest.look[part] = value;
          redraw();
        }),
      );
    }
    for (const trait of TRAITS) {
      const [name, low, high] = texts.traits[trait];
      const slider = document.createElement('input');
      Object.assign(slider, { type: 'range', min: '0', max: '100', step: '25', value: String(guest.traits[trait]) });
      slider.setAttribute('aria-label', name);
      const describeValue = () => slider.setAttribute('aria-valuetext', `${slider.value} %, ${Number(slider.value) < 50 ? low : Number(slider.value) > 50 ? high : texts.balanced}`);
      describeValue();
      slider.addEventListener('input', () => {
        guest.traits[trait] = Number(slider.value);
        describeValue();
      });
      const row = make('div', '');
      row.className = 'trait';
      row.append(make('span', low), slider, make('span', high));
      form.append(row);
    }
    const error = alertLine('');
    const submit = document.createElement('button');
    submit.type = 'submit';
    submit.className = 'main';
    submit.textContent = texts.send;
    form.append(make('p', texts.warning), error, submit);
    const turn = this.#show(form, this.#accountLinks());
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      submit.disabled = true;
      error.textContent = '';
      try {
        await this.#account.send(guest);
      } catch (reason) {
        if (turn !== this.#turn) return;
        // Ya lo había mandado desde otra pestaña: se le enseña cómo va.
        if (!(reason instanceof BackendError && reason.message === 'guest-alive')) {
          if (!this.#account.signedIn) return this.#fail(reason);
          console.error(reason);
          error.textContent = texts.sendFailed;
          submit.disabled = false;
          return;
        }
      }
      if (turn === this.#turn) void this.#refresh();
    });
  }

  #accountLinks(): HTMLElement {
    const texts = this.#texts;
    const box = document.createElement('footer');
    box.append(
      button(texts.signOut, () => {
        void this.#account.signOut();
        this.#showSignIn();
      }),
      button(texts.deleteAccount, () => this.#confirmDelete()),
      this.#privacyLine(),
    );
    return box;
  }

  #confirmDelete(): void {
    const texts = this.#texts;
    const error = alertLine('');
    const confirm = button(texts.deleteForever, async () => {
      confirm.disabled = true;
      try {
        await this.#account.delete();
        if (turn === this.#turn) this.#show(make('p', texts.deleted));
      } catch (reason) {
        console.error(reason);
        if (turn !== this.#turn) return;
        error.textContent = texts.failed;
        confirm.disabled = false;
      }
    });
    const turn = this.#show(make('p', texts.deleteWarning), error, confirm, button(texts.cancel, () => void this.#refresh()));
  }

  #privacyLine(): HTMLElement {
    const line = make('p', '');
    const link = document.createElement('a');
    link.href = `./privacidad.html#${this.#language()}`;
    link.textContent = this.#texts.privacy;
    line.append(link);
    return line;
  }
}

/** El navegador puede tenerlo bloqueado: entonces no se recuerda la sesión. */
function storage(): Storage | { getItem(): null; setItem(): void; removeItem(): void } {
  try {
    return localStorage;
  } catch {
    return { getItem: () => null, setItem() {}, removeItem() {} };
  }
}

function make<K extends keyof HTMLElementTagNameMap>(tag: K, text: string): HTMLElementTagNameMap[K] {
  const created = document.createElement(tag);
  created.textContent = text;
  return created;
}

function alertLine(text: string): HTMLElement {
  const line = make('p', text);
  line.className = 'error';
  line.setAttribute('role', 'alert');
  return line;
}

function button(text: string, action: () => void): HTMLButtonElement {
  const created = make('button', text);
  created.type = 'button';
  created.addEventListener('click', action);
  return created;
}

function drawing(sex: NewGuest['sex'], look: Look): HTMLCanvasElement {
  const source = personSprite({ id: 0, sex, look }, 0, false);
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  canvas.style.width = `${source.width * 6}px`;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.getContext('2d')?.drawImage(source, 0, 0);
  return canvas;
}

function choices<T extends string | number>(
  name: string,
  title: string,
  options: ReadonlyArray<{ value: T; label: string; color: string | null }>,
  chosen: T,
  change: (value: T) => void,
): HTMLElement {
  const row = make('div', '');
  row.className = 'choice';
  const heading = make('span', title);
  heading.setAttribute('aria-hidden', 'true');
  const group = document.createElement('fieldset');
  group.append(make('legend', title));
  for (const { value, label, color } of options) {
    const box = document.createElement('label');
    const radio = document.createElement('input');
    Object.assign(radio, { type: 'radio', name: `guest-${name}`, checked: value === chosen });
    radio.addEventListener('change', () => change(value));
    const face = make('span', color === null ? label : '');
    if (color !== null) {
      radio.setAttribute('aria-label', label);
      face.className = 'swatch';
      face.style.background = color;
    }
    box.append(radio, face);
    group.append(box);
  }
  row.append(heading, group);
  return row;
}
