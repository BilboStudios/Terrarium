import { type Camera, clampCamera, panCamera, type Size, zoomCamera } from './camera.ts';
import { clockAt, parseRecording, peopleAt, type Recording } from './recording.ts';
import { Scene } from './scene.ts';
import { TILE } from './sprites.ts';

/** Instantes grabados por segundo a velocidad 1. */
const FRAMES_PER_SECOND = 2.5;
const MAX_PIXEL_RATIO = 2;

function element<T extends HTMLElement>(id: string, type: new () => T): T {
  const found = document.getElementById(id);
  if (!(found instanceof type)) throw new Error(`Falta #${id} en la página`);
  return found;
}

function start(recording: Recording): void {
  const canvas = element('map', HTMLCanvasElement);
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('Este navegador no puede dibujar el mapa');
  const playButton = element('play', HTMLButtonElement);
  const timeline = element('timeline', HTMLInputElement);
  const date = element('date', HTMLElement);
  const hour = element('hour', HTMLElement);
  const population = element('population', HTMLElement);

  const scene = new Scene(recording);
  const lastFrame = recording.frames - 1;
  timeline.max = String(lastFrame);
  let time = 0;
  let speed = 1;
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let view: Size = { width: 1, height: 1 };
  let ratio = 1;
  let camera: Camera = { ...centreOf(recording), scale: 0 };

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
    camera = panCamera(camera, view, scene.world, dx * ratio, dy * ratio);
  };

  // Reproducción

  function setPlaying(value: boolean): void {
    if (value && time >= lastFrame) time = 0;
    playing = value;
    playButton.dataset['state'] = playing ? 'playing' : 'paused';
    playButton.setAttribute('aria-label', playing ? 'Pausar' : 'Reproducir');
  }

  function peopleText(): string {
    const people = peopleAt(recording, Math.floor(time));
    const asleep = people.filter(({ activity }) => activity === 'sleep').length;
    const total = `${people.length} ${people.length === 1 ? 'habitante' : 'habitantes'}`;
    return asleep > 0 ? `${total}, ${asleep} durmiendo` : total;
  }

  function updatePanel(): void {
    const clock = clockAt(recording, time);
    const minutes = Math.floor((clock.hour * 60) / 10) * 10;
    const pad = (value: number) => String(value).padStart(2, '0');
    const texts: Array<[HTMLElement, string]> = [
      [date, `Año ${clock.year}, día ${clock.day}`],
      [hour, `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`],
      [population, peopleText()],
    ];
    for (const [target, text] of texts) if (target.textContent !== text) target.textContent = text;
    timeline.value = String(Math.floor(time));
    timeline.setAttribute('aria-valuetext', `${date.textContent}, ${hour.textContent}`);
  }

  let previous = performance.now();
  function tick(now: number): void {
    const elapsed = Math.min(now - previous, 100) / 1000;
    previous = now;
    if (playing) {
      time = Math.min(time + elapsed * FRAMES_PER_SECOND * speed, lastFrame);
      if (time >= lastFrame) setPlaying(false);
    }
    scene.draw(context as CanvasRenderingContext2D, view, camera, time, now);
    updatePanel();
    requestAnimationFrame(tick);
  }

  // Controles

  playButton.addEventListener('click', () => setPlaying(!playing));
  timeline.addEventListener('input', () => {
    time = Number(timeline.value);
  });
  for (const radio of document.querySelectorAll<HTMLInputElement>('input[name="speed"]')) {
    radio.addEventListener('change', () => {
      speed = Number(radio.value);
    });
    if (radio.checked) speed = Number(radio.value);
  }
  element('zoom-in', HTMLButtonElement).addEventListener('click', () => zoom(1.5));
  element('zoom-out', HTMLButtonElement).addEventListener('click', () => zoom(1 / 1.5));

  const fingers = new Map<number, { x: number; y: number }>();
  const spread = () => {
    const [a, b] = [...fingers.values()];
    return a && b ? { distance: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : null;
  };
  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId, { x: event.offsetX, y: event.offsetY });
  });
  canvas.addEventListener('pointermove', (event) => {
    const finger = fingers.get(event.pointerId);
    if (!finger) return;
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
  for (const type of ['pointerup', 'pointercancel'] as const) {
    canvas.addEventListener(type, (event) => fingers.delete(event.pointerId));
  }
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
  setPlaying(playing);
  document.body.dataset['ready'] = '';
  requestAnimationFrame(tick);
}

/** Centro del grupo al empezar, en píxeles del mundo. */
function centreOf(recording: Recording): { x: number; y: number } {
  const people = peopleAt(recording, 0);
  const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
  if (people.length === 0) return { x: (recording.map.width * TILE) / 2, y: (recording.map.height * TILE) / 2 };
  return { x: average(people.map(({ x }) => x)) * TILE, y: average(people.map(({ y }) => y)) * TILE };
}

try {
  const response = await fetch('./recording.json');
  if (!response.ok) throw new Error('No se ha encontrado la grabación');
  start(parseRecording(await response.json()));
} catch (error) {
  element('message', HTMLElement).textContent = `No se puede mostrar el mundo. ${(error as Error).message}.`;
}
