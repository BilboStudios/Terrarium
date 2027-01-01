// Dibujos en píxeles. Cada letra es un color de la paleta de cada uno; el punto es transparente.
import type { Look, PersonRef } from './person.ts';

export const TILE = 16;
export const PERSON_WIDTH = 10;
export const PERSON_HEIGHT = 14;
export const BUSH_SIZE = 16;
export const HUT_WIDTH = 38;
export const HUT_HEIGHT = 34;
export const TREE_WIDTH = 26;
export const TREE_HEIGHT = 34;

const OUTLINE = '#2b2230';

const HEADS = {
  female: ['..hhhh..', '.hhhhhh.', '.hssssh.', '.hksskh.', '.hssssh.', '..cccc..', '.sccccs.', '.sccccs.', '..cccc..', '.dccccd.'],
  male: ['..hhhh..', '.hhhhhh.', '.hssssh.', '.skssks.', '..ssss..', '.cccccc.', '.sccccs.', '.sccccs.', '..cccc..', '..dddd..'],
};
const LEGS = [
  ['..s..s..', '..s..s..'],
  ['..s..s..', '.....s..'],
  ['..s..s..', '..s.....'],
];

// Quien pide un habitante guarda la posición de cada color: se pueden añadir al final, pero no quitar ni cambiar de orden.
export const SKINS = ['#f0c39b', '#d99e70', '#b0744a', '#7d4f35'] as const;
export const HAIRS = ['#2f2430', '#5b3626', '#8f5a2c', '#c98f3d', '#a8452e'] as const;
const ELDER_HAIR = '#d8d4dc';
export const CLOTHES = [
  ['#c8553d', '#933a30'],
  ['#e0a63c', '#ab7528'],
  ['#5a6fa8', '#3f4c7c'],
  ['#8d5a92', '#633f6b'],
  ['#d9ceb4', '#a4977d'],
  ['#3f8a86', '#2c625f'],
] as const;

const cache = new Map<string, HTMLCanvasElement>();

export function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Este navegador no puede dibujar el mapa');
  return [canvas, context];
}

/** Pinta los píxeles con un borde oscuro de un píxel alrededor. */
function paint(rows: string[], palette: Record<string, string>): HTMLCanvasElement {
  const width = rows[0]?.length ?? 0;
  const [canvas, context] = createCanvas(width + 2, rows.length + 2);
  const each = (draw: (x: number, y: number, color: string) => void) =>
    rows.forEach((row, y) =>
      [...row].forEach((letter, x) => {
        const color = palette[letter];
        if (color) draw(x + 1, y + 1, color);
      }),
    );
  context.fillStyle = OUTLINE;
  each((x, y) => {
    context.fillRect(x - 1, y, 3, 1);
    context.fillRect(x, y - 1, 1, 3);
  });
  each((x, y, color) => {
    context.fillStyle = color;
    context.fillRect(x, y, 1, 1);
  });
  return canvas;
}

/** El aspecto elegido o, si no, uno que sale del número del habitante, así que siempre es el mismo. */
function lookOf({ id, look }: Pick<PersonRef, 'id' | 'look'>): Look {
  if (look) return look;
  const hash = Math.imul(id, 2654435761) >>> 0;
  return { skin: hash % SKINS.length, hair: (hash >>> 5) % HAIRS.length, clothes: (hash >>> 11) % CLOTHES.length };
}

/** `step` es 0 parado, 1 o 2 andando. */
export function personSprite(person: PersonRef, step: number, elder: boolean): HTMLCanvasElement {
  const { sex } = person;
  const look = lookOf(person);
  const skin = SKINS[look.skin] ?? SKINS[0];
  const hair = elder ? ELDER_HAIR : (HAIRS[look.hair] ?? HAIRS[0]);
  const [cloth, shade] = CLOTHES[look.clothes] ?? CLOTHES[0];
  const key = [skin, hair, cloth, sex, step].join();
  let sprite = cache.get(key);
  if (!sprite) {
    const palette = { s: skin, h: hair, c: cloth, d: shade, k: OUTLINE };
    sprite = paint([...HEADS[sex], ...(LEGS[step] ?? [])], palette);
    cache.set(key, sprite);
  }
  return sprite;
}

const INFANT = ['.sss.', 'sksks', 'ccccc', '.ccc.'];

export function infantSprite(id: number): HTMLCanvasElement {
  const skin = SKINS[lookOf({ id }).skin] ?? SKINS[0];
  const key = `infant${skin}`;
  let sprite = cache.get(key);
  if (!sprite) {
    sprite = paint(INFANT, { s: skin, k: OUTLINE, c: '#f6efe0' });
    cache.set(key, sprite);
  }
  return sprite;
}

const BERRIES = [[6, 4], [9, 7], [4, 9], [11, 11], [7, 11], [5, 7], [12, 8], [3, 12]] as const;

export function bushSprite(food: number): HTMLCanvasElement {
  const berries = Math.min(food, BERRIES.length);
  const key = `bush${berries}`;
  let sprite = cache.get(key);
  if (!sprite) {
    const rows = Array.from({ length: BUSH_SIZE - 2 }, (_, y) =>
      Array.from({ length: BUSH_SIZE - 2 }, (_, x) => {
        // Tres bolas de hojas, con la luz arriba a la izquierda.
        const leaf = y < 13 && [[6.5, 4.5, 4.3], [3.8, 8.8, 3.9], [9.4, 8.8, 3.9]].some(
          ([cx = 0, cy = 0, r = 0]) => (x - cx) ** 2 + (y - cy) ** 2 < r * r,
        );
        if (!leaf) return '.';
        const light = x + y * 1.5 + ((x * 7 + y * 5) % 4);
        return light < 13 ? 'l' : light < 21 ? 'm' : 'd';
      }).join(''),
    );
    sprite = paint(rows, berries > 0 ? { l: '#4f9a4a', m: '#37793f', d: '#285c38' } : { l: '#86a862', m: '#6b8c52', d: '#527044' });
    const context = sprite.getContext('2d');
    for (const [x, y] of BERRIES.slice(0, berries)) {
      if (!context) break;
      context.fillStyle = '#d63a55';
      context.fillRect(x, y, 2, 2);
      context.fillStyle = '#ff9aa5';
      context.fillRect(x, y, 1, 1);
    }
    cache.set(key, sprite);
  }
  return sprite;
}

/** Ramas de un árbol sin hojas, desde lo alto hasta donde empieza el tronco. */
const TWIGS = [
  '........................',
  '...........t............',
  '...........t.....u......',
  '......t....t.....u......',
  '......t....tu...uu......',
  '...t..tt...tu...u.......',
  '...tt..t...tu..uu..u....',
  '....tt.tt..tu..u..uu....',
  '.....tt.t..tu.uu.uu.....',
  '......tttt.tu.uuuu......',
  '........tt.tuuuu........',
  '.........tttuuu.........',
  '..........ttuu..........',
];

/** Copa redonda sobre un tronco. Con poca leña clarea y sin nada se queda en las ramas. */
export function treeSprite(cell: number, wood: number): HTMLCanvasElement {
  const shape = cell % 3;
  const fullness = wood === 0 ? 0 : wood <= 2 ? 1 : 2;
  const key = `tree${shape}${fullness}`;
  let sprite = cache.get(key);
  if (!sprite) {
    const sway = shape - 1;
    const balls = [
      [12 + sway, 6.5, 6],
      [6.5, 12.5, 6],
      [17.5, 12 + sway, 6],
      [12, 15.5, 6.3],
    ].map(([x = 0, y = 0, r = 0]) => [x, y, fullness === 2 ? r : r * 0.72] as const);
    const rows = Array.from({ length: TREE_HEIGHT - 2 }, (_, y) =>
      Array.from({ length: TREE_WIDTH - 2 }, (_, x) => {
        if (fullness > 0 && balls.some(([cx, cy, r]) => (x - cx) ** 2 + (y - cy) ** 2 < r * r)) {
          const light = x * 0.8 + y * 1.5 + ((x * 7 + y * 5) % 5);
          return light < 19 ? 'l' : light < 33 ? 'm' : 'd';
        }
        if (fullness === 0 && y < TWIGS.length) return TWIGS[y]?.[shape === 1 ? 23 - x : x] ?? '.';
        const trunk = y >= TWIGS.length && x >= 10 && x <= 13;
        const roots = y >= 30 && x >= 9 && x <= 14;
        return trunk || roots ? (x <= 11 ? 't' : 'u') : '.';
      }).join(''),
    );
    sprite = paint(rows, { l: '#5fa653', m: '#3d8447', d: '#2a6240', t: '#8a5a3a', u: '#6b4230' });
    cache.set(key, sprite);
  }
  return sprite;
}

const FLAMES = [
  ['....r.....', '...rr.....', '...rro.r..', '..rroo.r..', '..rooorr..', '.rrooyorr.', '.rooyyoor.', '.royywyor.', '..oywwyo..'],
  ['.....r....', '....rr....', '.r..orr...', '.r.roor...', '.rrooorr..', '.roooyorr.', '.rooyyoor.', '.royywyor.', '..oywwyo..'],
  ['..........', '...r......', '...rr..r..', '..roor.r..', '..rooorr..', '.rroyoorr.', '.rooyyoor.', '.royywyor.', '..oywwyo..'],
];

/** La llama va aparte de la leña, porque brilla y no lleva borde. */
export function flameSprite(frame: number): HTMLCanvasElement {
  const key = `flame${frame}`;
  let sprite = cache.get(key);
  if (!sprite) {
    const rows = FLAMES[frame % FLAMES.length] ?? [];
    const colors: Record<string, string> = { r: '#e2503a', o: '#f58b34', y: '#ffd256', w: '#fff6c8' };
    const [canvas, context] = createCanvas(rows[0]?.length ?? 1, rows.length);
    rows.forEach((row, y) =>
      [...row].forEach((letter, x) => {
        const color = colors[letter];
        if (!color) return;
        context.fillStyle = color;
        context.fillRect(x, y, 1, 1);
      }),
    );
    sprite = canvas;
    cache.set(key, sprite);
  }
  return sprite;
}

export function logsSprite(): HTMLCanvasElement {
  let sprite = cache.get('logs');
  if (!sprite) {
    sprite = paint(['tt......tt', '.tttuuttt.', 'uuuttttuuu'], { t: '#8a5a3a', u: '#5e3a2b' });
    cache.set('logs', sprite);
  }
  return sprite;
}

/** Una choza según lo avanzada que va: ramas en el suelo, el armazón, medio techo o terminada. */
export function hutSprite(progress: number): HTMLCanvasElement {
  const stage = progress >= 1 ? 3 : progress >= 0.6 ? 2 : progress >= 0.25 ? 1 : 0;
  const key = `hut${stage}`;
  let sprite = cache.get(key);
  if (!sprite) {
    const rows = Array.from({ length: HUT_HEIGHT - 2 }, (_, y) =>
      Array.from({ length: HUT_WIDTH - 2 }, (_, x) => hutPixel(x, y, stage)).join(''),
    );
    const palette = { a: '#e3bd6a', b: '#c99a4b', c: '#a1753a', w: '#96633f', v: '#7a4d33', p: '#8a5a3a', k: '#2f2029' };
    sprite = paint(rows, palette);
    cache.set(key, sprite);
  }
  return sprite;
}

function hutPixel(x: number, y: number, stage: number): string {
  const middle = 17.5;
  const side = Math.abs(x - middle);
  const eaves = 19;
  if (stage === 0) {
    // Un montón de ramas donde irá.
    if (y >= 28 && side < 11 - (31 - y) * 2) return (x + y) % 3 === 0 ? 'v' : 'p';
    return '.';
  }
  // El techo de paja, que se abre hacia abajo con el borde deshilachado.
  const slope = 2.5 + y * 0.82;
  const thatched = stage === 3 || (stage === 2 && x < middle);
  if (thatched && y < eaves + ((x * 5) % 3) && side < slope) {
    const light = x * 0.6 + y + ((x * 3 + y) % 4);
    return y % 6 === 5 ? 'c' : light < 20 ? 'a' : light < 33 ? 'b' : 'c';
  }
  if (y < eaves + 1) return Math.abs(side - slope + 1) < 1 || (y > 3 && y % 8 === 7 && side < slope) ? 'p' : '.';
  if (side >= 14) return '.';
  if (stage === 3) {
    if (side < 4 && y >= 21) return 'k';
    if (side < 5 && y >= 20) return 'p';
    return x % 4 === 0 ? 'v' : 'w';
  }
  if (stage === 2 && x < middle - 4) return x % 4 === 0 ? 'v' : 'w';
  return side >= 12 || (side >= 4 && side < 5.5) ? 'p' : '.';
}

const RABBIT = ['..ff......', '...eff....', '.....ffff.', '.fffffffkf', 'wffffffff.', 'wfffffff..', '..ff..ff..'];
const DEER = [
  '........n..n.n',
  '.........nnnn.',
  '..........ff..',
  '.........fkff.',
  '.........fffk.',
  '.ffffffffff...',
  'wfofffoffff...',
  '.ffofffoff....',
  '.ffffffwww....',
  '.ff.....ff....',
  '.f.f....f.f...',
  '.f.f....f.f...',
];
const DEER_WALKING = [...DEER.slice(0, 10), '..ff.....ff...', '..ff.....ff...'];
const FUR = ['#b08a63', '#d3c2a8', '#8f7a6c'];

/** Mira a la derecha; para el otro lado se dibuja del revés. Las crías no tienen cuernos. */
export function animalSprite(species: 'rabbit' | 'deer', id: number, step: boolean, young: boolean): HTMLCanvasElement {
  const look = species === 'rabbit' ? id % FUR.length : 0;
  const key = `${species}${look}${step}${young}`;
  let sprite = cache.get(key);
  if (!sprite) {
    sprite =
      species === 'rabbit'
        ? paint(RABBIT, { f: FUR[look] ?? '', e: '#e3a79a', w: '#f6efe0', k: OUTLINE })
        : paint(step ? DEER_WALKING : DEER, { f: '#b5713c', o: young ? '#f3dfbd' : '#a4632f', w: '#f0dcc0', k: OUTLINE, ...(young ? {} : { n: '#d9c9a3' }) });
    cache.set(key, sprite);
  }
  return sprite;
}
