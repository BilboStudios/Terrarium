import type { Camera, Size } from './camera.ts';
import { clockAt, foodAt, peopleAt, type Recording, type VisiblePerson } from './recording.ts';
import { BUSH_SIZE, bushSprite, infantSprite, PERSON_HEIGHT, PERSON_WIDTH, personSprite, TILE } from './sprites.ts';
import { paintTerrain } from './terrain.ts';

/** Luz de cada hora: color que se multiplica sobre la escena. Entre horas se mezcla. */
const LIGHT: ReadonlyArray<readonly [hour: number, r: number, g: number, b: number]> = [
  [0, 100, 114, 178],
  [5, 106, 118, 180],
  [6.5, 236, 178, 158],
  [8, 255, 250, 238],
  [17.5, 255, 246, 226],
  [20, 246, 168, 128],
  [21.5, 120, 118, 178],
  [24, 100, 114, 178],
];

export function lightAt(hour: number): string {
  const index = Math.max(1, LIGHT.findIndex(([start]) => start > hour));
  const before = LIGHT[index - 1];
  const after = LIGHT[index];
  if (!before || !after) return 'rgb(255 255 255)';
  const mix = (hour - before[0]) / (after[0] - before[0]);
  const channel = (i: 1 | 2 | 3) => Math.round(before[i] + (after[i] - before[i]) * mix);
  return `rgb(${channel(1)} ${channel(2)} ${channel(3)})`;
}

export class Scene {
  readonly world: Size;
  #recording: Recording;
  readonly #terrain: HTMLCanvasElement;
  /** Casillas de agua con destellos y su número, que decide cuándo brillan. */
  readonly #ripples: Array<{ x: number; y: number; seed: number }> = [];
  #food: number[] = [];
  #foodFrame = -1;

  constructor(recording: Recording) {
    this.#recording = recording;
    this.#terrain = paintTerrain(recording.map);
    const { width, terrain, water } = recording.map;
    for (let cell = 0; cell < terrain.length; cell++) {
      const seed = (Math.imul(cell, 2654435761) >>> 0) % 1000;
      if (seed > 160 || terrain[cell] !== water) continue;
      this.#ripples.push({ x: (cell % width) * TILE, y: Math.floor(cell / width) * TILE, seed });
    }
    this.world = { width: this.#terrain.width, height: this.#terrain.height };
  }

  /** Cambia a otro día del mismo mundo. */
  show(recording: Recording): void {
    if (recording === this.#recording) return;
    this.#recording = recording;
    this.#foodFrame = -1;
  }

  /** Dibuja el instante `time`. `now` son los milisegundos reales, para las animaciones. */
  draw(context: CanvasRenderingContext2D, view: Size, camera: Camera, time: number, now: number): void {
    const { scale } = camera;
    const left = camera.x - view.width / scale / 2;
    const top = camera.y - view.height / scale / 2;
    const right = left + view.width / scale;
    const bottom = top + view.height / scale;
    const visible = (x: number, y: number) => x > left - TILE && x < right + TILE && y > top - TILE && y < bottom + TILE;

    context.setTransform(1, 0, 0, 1, 0, 0);
    context.imageSmoothingEnabled = scale < 1;
    context.drawImage(this.#terrain, left, top, right - left, bottom - top, 0, 0, view.width, view.height);
    context.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);

    this.#drawRipples(context, visible, now);
    this.#updateFood(time);

    // De atrás hacia delante, para que quien está más abajo tape a quien está detrás.
    const items: Array<{ y: number; draw: () => void }> = [];
    const { width } = this.#recording.map;
    this.#recording.bushes.forEach(({ cell }, i) => {
      const x = (cell % width) * TILE;
      const y = Math.floor(cell / width) * TILE;
      if (!visible(x, y)) return;
      items.push({ y: y + BUSH_SIZE / 2, draw: () => context.drawImage(bushSprite(this.#food[i] ?? 0), x, y) });
    });
    for (const person of peopleAt(this.#recording, time)) {
      // Un pequeño desvío fijo, para que no se tapen del todo si comparten casilla.
      const x = person.x * TILE + TILE / 2 + ((person.id * 5) % 9) - 4;
      const y = person.y * TILE + TILE - 2 - ((person.id * 7) % 6);
      if (!visible(x, y)) continue;
      items.push({ y, draw: () => drawPerson(context, person, x, y, time, now) });
    }
    items.sort((a, b) => a.y - b.y);
    for (const item of items) item.draw();

    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalCompositeOperation = 'multiply';
    context.fillStyle = lightAt(clockAt(this.#recording, time).hour);
    context.fillRect(0, 0, view.width, view.height);
    context.globalCompositeOperation = 'source-over';
  }

  #updateFood(time: number): void {
    const frame = Math.floor(time);
    if (frame === this.#foodFrame) return;
    this.#food = foodAt(this.#recording, frame);
    this.#foodFrame = frame;
  }

  /** Destellos que van y vienen sobre el agua. */
  #drawRipples(context: CanvasRenderingContext2D, visible: (x: number, y: number) => boolean, now: number): void {
    context.fillStyle = 'rgb(220 246 244 / 0.55)';
    for (const { x, y, seed } of this.#ripples) {
      const phase = (now / 2600 + seed / 160) % 1;
      if (phase > 0.5 || !visible(x, y)) continue;
      const length = Math.round(Math.sin(phase * 2 * Math.PI) * 6);
      context.fillRect(x + 8 - length, y + 5 + (seed % 6), length * 2, 1);
    }
  }
}

function drawPerson(
  context: CanvasRenderingContext2D,
  person: VisiblePerson,
  x: number,
  y: number,
  time: number,
  now: number,
): void {
  if (person.stage === 'infant') {
    drawInfant(context, person, x, y);
    return;
  }
  if (person.activity === 'sleep' && person.walking === 0) {
    drawSleeper(context, person, x, y, now);
    return;
  }
  // El paso va con el avance real: en directo caminan despacio y al acelerar, deprisa.
  const stride = Math.floor(time * 3 + person.id) % 4;
  const step = person.walking === 0 ? 0 : [1, 0, 2, 0][stride] ?? 0;
  const breath = Math.floor(now / 900 + person.id * 0.37) % 2;
  const bounce = person.walking === 0 ? breath : step === 0 ? 1 : 0;
  context.fillStyle = 'rgb(30 40 30 / 0.28)';
  context.fillRect(x - 4, y - 1, 8, 2);
  context.fillRect(x - 3, y - 2, 6, 4);
  const size = sizeOf(person);
  const width = PERSON_WIDTH * size;
  const height = PERSON_HEIGHT * size;
  const sprite = personSprite(person.id, person.sex, step, person.stage === 'elder');
  context.drawImage(sprite, x - width / 2, y - height + 1 - bounce, width, height);
  if (person.activity === 'eat' && person.walking === 0) {
    // Se lleva una baya a la boca.
    const lift = Math.floor(now / 300 + person.id) % 2 === 0 ? 0 : 3;
    context.fillStyle = '#d63a55';
    context.fillRect(x + 2, y - 5 - lift, 2, 2);
  }
}

function sizeOf(person: VisiblePerson): number {
  return person.stage === 'child' ? 0.72 : 1;
}

/** Un bebé envuelto, a la altura de los brazos de quien lo lleva. */
function drawInfant(context: CanvasRenderingContext2D, person: VisiblePerson, x: number, y: number): void {
  context.drawImage(infantSprite(person.id), Math.round(x) - 3, Math.round(y) - 9);
}

/** Tumbado, con una zeta que sube. */
function drawSleeper(context: CanvasRenderingContext2D, person: VisiblePerson, x: number, y: number, now: number): void {
  context.fillStyle = 'rgb(30 40 30 / 0.28)';
  context.fillRect(x - 7, y - 2, 14, 3);
  context.save();
  context.translate(x, y - 4);
  context.rotate(-Math.PI / 2);
  const width = PERSON_WIDTH * sizeOf(person);
  const height = PERSON_HEIGHT * sizeOf(person);
  const sprite = personSprite(person.id, person.sex, 0, person.stage === 'elder');
  context.drawImage(sprite, -width / 2, -height / 2, width, height);
  context.restore();
  const phase = (now / 2400 + person.id * 0.37) % 1;
  const left = Math.round(x - 5 + phase * 3);
  const top = Math.round(y - 12 - phase * 8);
  context.fillStyle = `rgb(255 255 255 / ${(1 - phase).toFixed(2)})`;
  context.fillRect(left, top, 4, 1);
  context.fillRect(left + 2, top + 1, 1, 1);
  context.fillRect(left + 1, top + 2, 1, 1);
  context.fillRect(left, top + 3, 4, 1);
}
