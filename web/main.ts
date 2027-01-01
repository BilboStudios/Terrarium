import { BACKEND } from './backend.ts';
import { type Camera, clampCamera, panCamera, type Size, zoomCamera } from './camera.ts';
import { element } from './dom.ts';
import { Days, fetchJson, locate } from './days.ts';
import { GuestPanel } from './guest-panel.ts';
import { CardPanel, linkPeople } from './panel.ts';
import { describe } from './news.ts';
import { Newspaper, paperAddress, parsePaperAddress } from './newspaper.ts';
import { latestPaper } from './paper.ts';
import { clockAt, clockAtStep, peopleAt, type Recording, RECORDING_VERSION } from './recording.ts';
import { Scene } from './scene.ts';
import { lastVisibleStep, parseSite, type Site } from './site.ts';
import { TILE } from './sprites.ts';
import { chooseLanguage, type FixedText, type Language, TEXTS } from './texts.ts';

/** Instantes grabados por segundo a velocidad 1. */
const FRAMES_PER_SECOND = 2.5;
const MAX_PIXEL_RATIO = 2;
const SITE_REFRESH_MS = 5 * 60 * 1000;
const NEWS_SHOWN = 8;
const LANGUAGE_KEY = 'language';

let language: Language = chooseLanguage(savedLanguage(), navigator.languages);

// El navegador puede tener bloqueado el almacenamiento: entonces solo no se recuerda la elección.
function savedLanguage(): string | null {
  try {
    return localStorage.getItem(LANGUAGE_KEY);
  } catch {
    return null;
  }
}

function setLanguage(value: Language): void {
  language = value;
  const texts = TEXTS[language];
  document.documentElement.lang = language;
  document.title = texts.title;
  for (const target of document.querySelectorAll<HTMLElement>('[data-text]')) {
    target.textContent = texts[target.dataset['text'] as FixedText];
  }
  for (const target of document.querySelectorAll<HTMLElement>('[data-label]')) {
    target.setAttribute('aria-label', texts[target.dataset['label'] as FixedText]);
  }
  for (const radio of document.querySelectorAll<HTMLInputElement>('input[name="language"]')) {
    radio.checked = radio.value === language;
  }
}

function start(initialSite: Site, days: Days, firstRecording: Recording, firstStep: number): void {
  const canvas = element('map', HTMLCanvasElement);
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('Este navegador no puede dibujar el mapa');
  const playButton = element('play', HTMLButtonElement);
  const timeline = element('timeline', HTMLInputElement);
  const date = element('date', HTMLElement);
  const hour = element('hour', HTMLElement);
  const population = element('population', HTMLElement);
  const liveButton = element('live', HTMLButtonElement);
  const speeds = element('speeds', HTMLFieldSetElement);
  const newsList = element('news', HTMLElement);
  const panel = new CardPanel();
  const paperLink = element('paper-link', HTMLAnchorElement);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  let site = initialSite;
  let recording = firstRecording;
  const scene = new Scene(recording);
  /** Paso del mundo que se está viendo, con decimales. */
  let step = firstStep;
  /** Instante equivalente dentro del día cargado. */
  let time = locate(site, step).time;
  /** Pegado al momento actual, a velocidad real. */
  let live = site.live !== null;
  let speed = 1;
  let playing = !calm.matches;
  let view: Size = { width: 1, height: 1 };
  let ratio = 1;
  /** El encuadre acompaña a la persona elegida hasta que se mueve el mapa a mano. */
  let following = false;
  let camera: Camera = { ...centreOf(recording, time), scale: 0 };

  // Encuadre

  function resize(): void {
    const box = canvas.getBoundingClientRect();
    const previousRatio = ratio;
    ratio = Math.min(devicePixelRatio || 1, MAX_PIXEL_RATIO);
    view = { width: Math.max(1, Math.round(box.width * ratio)), height: Math.max(1, Math.round(box.height * ratio)) };
    canvas.width = view.width;
    canvas.height = view.height;
    const scale = camera.scale ? (camera.scale / previousRatio) * ratio : (box.width < 600 ? 2 : 3) * ratio;
    camera = clampCamera({ ...camera, scale }, view, scene.world);
  }
  const middle = () => ({ x: view.width / 2, y: view.height / 2 });
  const zoom = (factor: number, point = middle()) => {
    camera = zoomCamera(camera, view, scene.world, factor, point);
  };
  const pan = (dx: number, dy: number) => {
    following = false;
    camera = panCamera(camera, view, scene.world, dx * ratio, dy * ratio);
  };

  function follow(elapsed: number): void {
    const target = following && panel.selected !== null ? scene.locate(panel.selected, time) : null;
    if (!target) return;
    // En pantallas estrechas la ficha tapa la parte de abajo: se le deja a la persona la de arriba.
    const y = target.y + (view.width / ratio <= 720 ? view.height * 0.12 : 0) / camera.scale;
    const share = calm.matches ? 1 : 1 - Math.exp(-elapsed * 6);
    camera = clampCamera(
      { ...camera, x: camera.x + (target.x - camera.x) * share, y: camera.y + (y - camera.y) * share },
      view,
      scene.world,
    );
  }

  // Ficha

  const stepsPerYear = () => (recording.time.daysPerYear * 24 * 60) / recording.time.minutesPerStep;
  const newspaper = new Newspaper(
    () => ({
      recording,
      step,
      stepsPerYear: stepsPerYear(),
      language,
      visible: (moment) => moment >= oldest() && moment <= newest(),
    }),
    (moment) => {
      setLive(false);
      step = moment;
    },
    () => clearAddress(),
  );
  const clearAddress = () => history.replaceState(null, '', location.pathname + location.search);

  /** La persona elegida o el periódico abierto van en la dirección de la página, así cada cosa tiene su enlace. */
  function openFromAddress(): void {
    const issue = parsePaperAddress(location.hash);
    if (issue) void newspaper.show(issue.year, issue.event);
    else newspaper.close();
    const id = /^#(\d+)$/.exec(location.hash)?.[1];
    panel.select(id === undefined ? null : Number(id));
    following = panel.selected !== null;
  }
  function choose(id: number | null): void {
    if (id === panel.selected) {
      following = id !== null;
      return;
    }
    if (id === null) clearAddress();
    else location.hash = String(id);
    openFromAddress();
  }
  function tap(x: number, y: number): void {
    const point = {
      x: camera.x + (x * ratio - view.width / 2) / camera.scale,
      y: camera.y + (y * ratio - view.height / 2) / camera.scale,
    };
    choose(scene.personAt(point.x, point.y, time, Math.max(TILE, (24 * ratio) / camera.scale)));
  }

  // Solo en directo: una grabación suelta no recibe a nadie.
  if (BACKEND && site.live) {
    new GuestPanel(BACKEND, () => language, (person) => {
      setPlaying(true);
      setLive(true);
      choose(person);
    });
  }

  // Reproducción

  const newest = () => lastVisibleStep(site, Date.now());
  const oldest = () => site.firstDay * site.stepsPerDay;

  function setPlaying(value: boolean): void {
    if (value && !site.live && step >= newest()) step = oldest();
    if (!value) setLive(false);
    playing = value;
    playButton.dataset['state'] = playing ? 'playing' : 'paused';
    playButton.dataset['label'] = playing ? 'pause' : 'play';
    playButton.setAttribute('aria-label', TEXTS[language][playing ? 'pause' : 'play']);
  }

  function setLive(value: boolean): void {
    live = value && site.live !== null;
    liveButton.setAttribute('aria-pressed', String(live));
    // En directo el tiempo pasa a su ritmo.
    speeds.disabled = live;
  }

  function moveTime(elapsed: number): void {
    const limit = newest();
    let next = step;
    if (live) next = limit;
    else if (playing) next = step + elapsed * FRAMES_PER_SECOND * speed;
    next = Math.max(oldest(), Math.min(next, limit));
    const target = locate(site, next);
    const loaded = days.get(target.day);
    // Mientras se descarga el día se queda en el último instante que tiene.
    if (!loaded) return;
    recording = loaded;
    scene.show(recording);
    step = next;
    time = target.time;
    if (target.day < site.lastDay && target.time > site.stepsPerDay / 2) days.get(target.day + 1);
    if (playing && !live && step >= limit) {
      if (site.live) setLive(true);
      else setPlaying(false);
    }
  }

  function peopleText(): string {
    const people = peopleAt(recording, Math.floor(time));
    const asleep = people.filter(({ activity }) => activity === 'sleep').length;
    return TEXTS[language].population(people.length, asleep);
  }

  function updatePanel(): void {
    const clock = clockAt(recording, time);
    const minutes = Math.floor((clock.hour * 60) / 10) * 10;
    const pad = (value: number) => String(value).padStart(2, '0');
    const texts: Array<[HTMLElement, string]> = [
      [date, TEXTS[language].date(clock.year, clock.day)],
      [hour, `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`],
      [population, peopleText()],
    ];
    for (const [target, text] of texts) if (target.textContent !== text) target.textContent = text;
    const issue = latestPaper(step, stepsPerYear());
    if (paperLink.hidden !== issue < 1) paperLink.hidden = issue < 1;
    if (paperLink.hash !== paperAddress(issue)) paperLink.href = paperAddress(issue);
    timeline.min = String(oldest());
    timeline.max = String(Math.floor(newest()));
    timeline.value = String(Math.floor(step));
    timeline.setAttribute('aria-valuetext', `${date.textContent}, ${hour.textContent}`);
  }

  let shownNews = '';
  function updateNews(): void {
    const items = recording.news.filter((item) => item.step <= step && describe(item, language, step) !== null).slice(-NEWS_SHOWN);
    const key = language + items.map((item) => `${item.step}${item.type}${item.people[0]?.id}`).join();
    if (key === shownNews) return;
    shownNews = key;
    newsList.replaceChildren(
      ...items.reverse().map((item) => {
        const { year, day } = clockAtStep(recording, item.step);
        const row = document.createElement('li');
        const when = document.createElement('small');
        when.textContent = TEXTS[language].date(year, day);
        row.append(when, linkPeople(describe(item, language, step) ?? ''));
        return row;
      }),
    );
  }

  let previous = performance.now();
  function tick(now: number): void {
    const elapsed = Math.min(now - previous, 100) / 1000;
    previous = now;
    moveTime(elapsed);
    follow(elapsed);
    scene.draw(context as CanvasRenderingContext2D, view, camera, time, now, panel.selected);
    updatePanel();
    updateNews();
    panel.update(recording, step, time, language);
    requestAnimationFrame(tick);
  }

  // Controles

  playButton.addEventListener('click', () => setPlaying(!playing));
  timeline.addEventListener('input', () => {
    setLive(false);
    step = Number(timeline.value);
  });
  liveButton.hidden = site.live === null;
  liveButton.addEventListener('click', () => {
    setPlaying(true);
    setLive(true);
  });
  if (site.live) {
    setInterval(async () => {
      try {
        const latest = parseSite(await fetchJson('site.json', ''));
        // La web ha cambiado mientras estaba abierta y esta página ya no sabría leer los días nuevos.
        if (latest.recordingVersion !== RECORDING_VERSION) location.reload();
        site = latest;
        panel.refresh();
      } catch {
        // Se sigue con lo que hay y se vuelve a probar luego.
      }
    }, SITE_REFRESH_MS);
  }
  for (const radio of document.querySelectorAll<HTMLInputElement>('input[name="speed"]')) {
    radio.addEventListener('change', () => {
      speed = Number(radio.value);
    });
    if (radio.checked) speed = Number(radio.value);
  }
  element('zoom-in', HTMLButtonElement).addEventListener('click', () => zoom(1.5));
  element('zoom-out', HTMLButtonElement).addEventListener('click', () => zoom(1 / 1.5));

  element('card-close', HTMLButtonElement).addEventListener('click', () => {
    choose(null);
    canvas.focus({ preventScroll: true });
  });
  addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !document.querySelector('dialog[open]')) choose(null);
  });
  addEventListener('hashchange', openFromAddress);

  /** Dónde empezó un toque que todavía no se ha convertido en arrastre. */
  let press: { x: number; y: number } | null = null;
  const fingers = new Map<number, { x: number; y: number }>();
  const spread = () => {
    const [a, b] = [...fingers.values()];
    return a && b ? { distance: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : null;
  };
  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    press = fingers.size === 0 ? { x: event.offsetX, y: event.offsetY } : null;
    fingers.set(event.pointerId, { x: event.offsetX, y: event.offsetY });
  });
  canvas.addEventListener('pointermove', (event) => {
    const finger = fingers.get(event.pointerId);
    if (!finger) return;
    // Un dedo nunca está quieto del todo: hasta unos píxeles sigue siendo un toque.
    if (press && Math.hypot(event.offsetX - press.x, event.offsetY - press.y) < 8) return;
    press = null;
    const before = spread();
    const moved = { x: event.offsetX - finger.x, y: event.offsetY - finger.y };
    fingers.set(event.pointerId, { x: event.offsetX, y: event.offsetY });
    const after = spread();
    if (before && after) {
      pan(after.x - before.x, after.y - before.y);
      if (before.distance > 0) zoom(after.distance / before.distance, { x: after.x * ratio, y: after.y * ratio });
    } else {
      pan(moved.x, moved.y);
    }
  });
  canvas.addEventListener('pointerup', (event) => {
    fingers.delete(event.pointerId);
    if (press) tap(press.x, press.y);
    press = null;
  });
  canvas.addEventListener('pointercancel', (event) => {
    fingers.delete(event.pointerId);
    press = null;
  });
  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      zoom(Math.exp(-event.deltaY * 0.0015), { x: event.offsetX * ratio, y: event.offsetY * ratio });
    },
    { passive: false },
  );
  const keys: Record<string, () => void> = {
    ' ': () => setPlaying(!playing),
    '+': () => zoom(1.5),
    '-': () => zoom(1 / 1.5),
    ArrowLeft: () => pan(60, 0),
    ArrowRight: () => pan(-60, 0),
    ArrowUp: () => pan(0, 60),
    ArrowDown: () => pan(0, -60),
  };
  canvas.addEventListener('keydown', (event) => {
    const action = keys[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  });

  new ResizeObserver(resize).observe(canvas);
  resize();
  setLive(live);
  setPlaying(playing || live);
  openFromAddress();
  document.body.dataset['ready'] = '';
  requestAnimationFrame(tick);
}

/** Centro de los habitantes, en píxeles del mundo. */
function centreOf(recording: Recording, time: number): { x: number; y: number } {
  const people = peopleAt(recording, time);
  const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
  if (people.length === 0) return { x: (recording.map.width * TILE) / 2, y: (recording.map.height * TILE) / 2 };
  return { x: average(people.map(({ x }) => x)) * TILE, y: average(people.map(({ y }) => y)) * TILE };
}

setLanguage(language);
for (const radio of document.querySelectorAll<HTMLInputElement>('input[name="language"]')) {
  radio.addEventListener('change', () => {
    setLanguage(radio.value as Language);
    try {
      localStorage.setItem(LANGUAGE_KEY, language);
    } catch {
      // No se recuerda.
    }
  });
}

try {
  const site = parseSite(await fetchJson('site.json', 'No se ha encontrado el mundo'));
  const days = new Days();
  const step = site.live ? lastVisibleStep(site, Date.now()) : site.startStep;
  start(site, days, await days.load(locate(site, step).day), step);
} catch (error) {
  console.error(error);
  const message = element('message', HTMLElement);
  message.dataset['text'] = 'failed';
  message.textContent = TEXTS[language].failed;
}
