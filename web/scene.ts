import type { Camera, Size } from './camera.ts';
import { animalsAt, clockAt, firesAt, foodAt, hutsAt, insideHuts, peopleAt, type Recording, type VisibleAnimal, type VisiblePerson, woodAt } from './recording.ts';
import {
  animalSprite,
  BUSH_SIZE,
  bushSprite,
  createCanvas,
  flameSprite,
  HUT_HEIGHT,
  HUT_WIDTH,
  hutSprite,
  infantSprite,
  logsSprite,
  PERSON_HEIGHT,
  PERSON_WIDTH,
  personSprite,
  TILE,
  TREE_HEIGHT,
  TREE_WIDTH,
  treeSprite,
} from './sprites.ts';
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

/** Radio de la luz de una hoguera, en píxeles del mundo. */
const GLOW = TILE * 5.5;
/** La luz se pinta en pequeño y se amplía: es suave y así no cuesta nada. */
const LIGHT_SHRINK = 4;

export class Scene {
  readonly world: Size;
  #recording: Recording;
  readonly #terrain: HTMLCanvasElement;
  /** Casillas de agua con destellos y su número, que decide cuándo brillan. */
  readonly #ripples: Array<{ x: number; y: number; seed: number }> = [];
  readonly #light = createCanvas(1, 1);
  #food: number[] = [];
  #wood: number[] = [];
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
  draw(
    context: CanvasRenderingContext2D,
    view: Size,
    camera: Camera,
    time: number,
    now: number,
    selected: number | null,
  ): void {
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
    this.#recording.trees.forEach(({ cell }, i) => {
      const x = (cell % width) * TILE + TILE / 2;
      const y = Math.floor(cell / width) * TILE + TILE - 2;
      if (!visible(x, y) && !visible(x, y - TREE_HEIGHT)) return;
      items.push({ y, draw: () => drawTree(context, treeSprite(cell, this.#wood[i] ?? 0), x, y) });
    });
    const fires = firesAt(this.#recording, time).map(({ cell }) => ({
      x: (cell % width) * TILE + TILE / 2,
      y: Math.floor(cell / width) * TILE + TILE - 4,
      cell,
    }));
    for (const { x, y } of fires) {
      items.push({ y, draw: () => context.drawImage(logsSprite(), x - 6, y - 3) });
    }
    for (const animal of animalsAt(this.#recording, time)) {
      const { x, y } = feetOf(animal);
      if (visible(x, y)) items.push({ y, draw: () => drawAnimal(context, animal, x, y, time) });
    }
    const people = peopleAt(this.#recording, time);
    const huts = hutsAt(this.#recording, time);
    const inside = insideHuts(this.#recording, huts, people);
    const sheltered = new Set(inside.values());
    const homes = huts.map(({ cell, progress }) => ({
      x: (cell % width) * TILE + TILE / 2,
      y: Math.floor(cell / width) * TILE + TILE - 5,
      cell,
      progress,
    }));
    for (const { x, y, progress } of homes) {
      if (!visible(x, y) && !visible(x - TILE, y - HUT_HEIGHT) && !visible(x + TILE, y)) continue;
      items.push({ y, draw: () => drawHut(context, hutSprite(progress), x, y) });
    }
    for (const person of people) {
      if (inside.has(person.id)) continue;
      const { x, y } = feetOf(person);
      if (!visible(x, y)) continue;
      items.push({ y, draw: () => drawPerson(context, person, x, y, time, now) });
    }
    items.sort((a, b) => a.y - b.y);
    for (const item of items) item.draw();

    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalCompositeOperation = 'multiply';
    context.imageSmoothingEnabled = true;
    const lights = [
      ...fires.map((fire) => ({ ...fire, size: 1 })),
      ...homes.filter(({ cell }) => sheltered.has(cell)).map((home) => ({ ...home, size: 0.35 })),
    ];
    const light = this.#paintLight(lightAt(clockAt(this.#recording, time).hour), view, lights, left, top, scale, now);
    context.drawImage(light, 0, 0, light.width * LIGHT_SHRINK, light.height * LIGHT_SHRINK);
    context.globalCompositeOperation = 'source-over';

    // Las llamas brillan por sí solas: van encima de la luz.
    context.imageSmoothingEnabled = scale < 1;
    context.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);
    for (const { x, y, cell } of fires) if (visible(x, y)) drawFlame(context, x, y, cell, now);

    for (const { x, y, cell } of homes) {
      if (!sheltered.has(cell) || !visible(x, y)) continue;
      context.fillStyle = '#ffb347';
      context.fillRect(x - 3, y - 7, 6, 6);
      drawSnore(context, x + 6, y - HUT_HEIGHT + 6, cell, now);
    }

    // La marca va encima de la luz, para que también se vea de noche.
    const chosen = people.find(({ id }) => id === selected);
    if (chosen) {
      drawMarker(context, chosen, now);
    }
  }

  /** Dónde está alguien, en píxeles del mundo y a media altura. Null si no se le ve en ese instante. */
  locate(id: number, time: number): { x: number; y: number } | null {
    const person = peopleAt(this.#recording, time).find((candidate) => candidate.id === id);
    if (!person) return null;
    const { x, y } = feetOf(person);
    return { x, y: y - middleOf(person) };
  }

  /** La persona más cercana a un punto del mundo, si hay alguna a menos de `reach` píxeles. */
  personAt(x: number, y: number, time: number, reach: number): number | null {
    let nearest: { id: number; distance: number } | null = null;
    for (const person of peopleAt(this.#recording, time)) {
      const feet = feetOf(person);
      const distance = Math.hypot(feet.x - x, feet.y - middleOf(person) - y);
      if (distance <= reach && (!nearest || distance < nearest.distance)) nearest = { id: person.id, distance };
    }
    return nearest?.id ?? null;
  }

  #updateFood(time: number): void {
    const frame = Math.floor(time);
    if (frame === this.#foodFrame) return;
    this.#food = foodAt(this.#recording, frame);
    this.#wood = woodAt(this.#recording, frame);
    this.#foodFrame = frame;
  }

  /** La luz de la hora, con un claro alrededor de cada hoguera y de las chozas con gente dentro. */
  #paintLight(
    ambient: string,
    view: Size,
    lights: ReadonlyArray<{ x: number; y: number; cell: number; size: number }>,
    left: number,
    top: number,
    scale: number,
    now: number,
  ): HTMLCanvasElement {
    const [canvas, context] = this.#light;
    const width = Math.ceil(view.width / LIGHT_SHRINK);
    const height = Math.ceil(view.height / LIGHT_SHRINK);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    context.globalCompositeOperation = 'source-over';
    context.fillStyle = ambient;
    context.fillRect(0, 0, width, height);
    context.globalCompositeOperation = 'lighter';
    for (const { x, y, cell, size } of lights) {
      const flicker = 1 + 0.03 * Math.sin(now / 170 + cell) + 0.02 * Math.sin(now / 67 + cell * 2);
      const radius = (GLOW * size * flicker * scale) / LIGHT_SHRINK;
      const cx = ((x - left) * scale) / LIGHT_SHRINK;
      const cy = ((y - 4 - top) * scale) / LIGHT_SHRINK;
      if (cx < -radius || cy < -radius || cx > width + radius || cy > height + radius) continue;
      const glow = context.createRadialGradient(cx, cy, 0, cx, cy, radius);
      glow.addColorStop(0, 'rgb(165 82 6)');
      glow.addColorStop(0.35, 'rgb(120 52 0)');
      glow.addColorStop(1, 'rgb(0 0 0)');
      context.fillStyle = glow;
      context.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    }
    return canvas;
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

function drawHut(context: CanvasRenderingContext2D, sprite: HTMLCanvasElement, x: number, y: number): void {
  context.fillStyle = 'rgb(30 40 30 / 0.28)';
  context.fillRect(x - 16, y - 2, 32, 5);
  context.drawImage(sprite, x - HUT_WIDTH / 2, y - HUT_HEIGHT + 2);
}

function drawTree(context: CanvasRenderingContext2D, sprite: HTMLCanvasElement, x: number, y: number): void {
  context.fillStyle = 'rgb(30 40 30 / 0.28)';
  context.fillRect(x - 8, y - 2, 16, 4);
  context.fillRect(x - 6, y - 3, 12, 6);
  context.drawImage(sprite, x - TREE_WIDTH / 2, y - TREE_HEIGHT + 1);
}

function drawFlame(context: CanvasRenderingContext2D, x: number, y: number, seed: number, now: number): void {
  const flame = flameSprite(Math.floor(now / 160 + seed) % 3);
  context.drawImage(flame, x - flame.width / 2, y - flame.height + 1);
  // Chispas que suben y se apagan.
  for (let i = 0; i < 2; i++) {
    const phase = (now / 1500 + seed * 0.31 + i / 2) % 1;
    context.fillStyle = `rgb(255 190 90 / ${(1 - phase).toFixed(2)})`;
    context.fillRect(Math.round(x - 2 + i * 4 + Math.sin(phase * 5 + seed) * 2), Math.round(y - 9 - phase * 13), 1, 1);
  }
}

/** Punto del suelo que pisa, en píxeles del mundo. */
function feetOf({ id, x, y }: VisiblePerson | VisibleAnimal): { x: number; y: number } {
  // Un pequeño desvío fijo, para que no se tapen del todo si comparten casilla.
  return { x: x * TILE + TILE / 2 + ((id * 5) % 9) - 4, y: y * TILE + TILE - 2 - ((id * 7) % 6) };
}

function middleOf(person: VisiblePerson): number {
  return person.stage === 'infant' || person.activity === 'sleep' ? 6 : (PERSON_HEIGHT * sizeOf(person)) / 2;
}

/** Flecha que señala desde arriba a la persona elegida. */
function drawMarker(context: CanvasRenderingContext2D, person: VisiblePerson, now: number): void {
  const feet = feetOf(person);
  const x = Math.round(feet.x);
  const y = Math.round(feet.y - middleOf(person) * 2) - 8 - (Math.floor(now / 400) % 2);
  for (const [color, grow] of [['#123c46', 1], ['#f4fbf6', 0]] as const) {
    context.fillStyle = color;
    for (let row = 0; row < 3; row++) {
      const half = 3 - row;
      context.fillRect(x - half - grow, y + row - grow, half * 2 + grow * 2, 1 + grow * 2);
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
  if (person.activity === 'warm-up' && person.walking === 0) {
    // Se sienta: no se le ven las piernas.
    const seen = sprite.height - 3;
    context.drawImage(sprite, 0, 0, sprite.width, seen, x - width / 2, y - seen * size + 1, width, seen * size);
    return;
  }
  context.drawImage(sprite, x - width / 2, y - height + 1 - bounce, width, height);
  if (person.activity === 'eat' && person.walking === 0) {
    // Se lleva una baya a la boca.
    const lift = Math.floor(now / 300 + person.id) % 2 === 0 ? 0 : 3;
    context.fillStyle = '#d63a55';
    context.fillRect(x + 2, y - 5 - lift, 2, 2);
  }
}

/** Los conejos van a saltos y los ciervos, al paso. */
function drawAnimal(context: CanvasRenderingContext2D, animal: VisibleAnimal, x: number, y: number, time: number): void {
  const { id, species, young, moving, facing } = animal;
  const beat = moving ? Math.floor(time * 4 + id) % 2 : 0;
  const sprite = animalSprite(species, id, species === 'deer' && beat === 1, young);
  const size = young ? 0.65 : 1;
  const half = (sprite.width * size) / 2;
  const hop = species === 'rabbit' ? beat * 3 : 0;
  context.fillStyle = 'rgb(30 40 30 / 0.28)';
  context.fillRect(x - half + 1, y - 1, half * 2 - 2, 2);
  context.save();
  context.translate(x, y + 1 - hop);
  context.scale(facing * size, size);
  context.drawImage(sprite, -sprite.width / 2, -sprite.height);
  context.restore();
}

function sizeOf(person: VisiblePerson): number {
  return person.stage === 'child' ? 0.72 : 1;
}

/** Un bebé envuelto, a la altura de los brazos de quien lo lleva. */
function drawInfant(context: CanvasRenderingContext2D, person: VisiblePerson, x: number, y: number): void {
  context.drawImage(infantSprite(person.id), Math.round(x) - 3, Math.round(y) - 9);
}

/** Tumbado y roncando. */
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
  drawSnore(context, x, y, person.id, now);
}

/** Una zeta que sube y se apaga. */
function drawSnore(context: CanvasRenderingContext2D, x: number, y: number, seed: number, now: number): void {
  const phase = (now / 2400 + seed * 0.37) % 1;
  const left = Math.round(x - 5 + phase * 3);
  const top = Math.round(y - 12 - phase * 8);
  context.fillStyle = `rgb(255 255 255 / ${(1 - phase).toFixed(2)})`;
  context.fillRect(left, top, 4, 1);
  context.fillRect(left + 2, top + 1, 1, 1);
  context.fillRect(left + 1, top + 2, 1, 1);
  context.fillRect(left, top + 3, 4, 1);
}
