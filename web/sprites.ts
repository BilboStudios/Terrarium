// Dibujos en píxeles. Cada letra es un color de la paleta de cada uno; el punto es transparente.

export const TILE = 16;
export const PERSON_WIDTH = 10;
export const PERSON_HEIGHT = 14;
export const BUSH_SIZE = 16;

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

const SKINS = ['#f0c39b', '#d99e70', '#b0744a', '#7d4f35'];
const HAIRS = ['#2f2430', '#5b3626', '#8f5a2c', '#c98f3d', '#a8452e'];
const ELDER_HAIR = '#d8d4dc';
const CLOTHES = [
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

/** El aspecto sale del número del habitante, así que siempre es el mismo. `step` es 0 parado, 1 o 2 andando. */
export function personSprite(
  id: number,
  sex: 'female' | 'male',
  step: number,
  elder: boolean,
): HTMLCanvasElement {
  const look = Math.imul(id, 2654435761) >>> 0;
  const skin = SKINS[look % SKINS.length] ?? '';
  const hair = elder ? ELDER_HAIR : (HAIRS[(look >>> 5) % HAIRS.length] ?? '');
  const [cloth, shade] = CLOTHES[(look >>> 11) % CLOTHES.length] ?? ['', ''];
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
  const look = Math.imul(id, 2654435761) >>> 0;
  const skin = SKINS[look % SKINS.length] ?? '';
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
