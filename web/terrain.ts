import { createCanvas, TILE } from './sprites.ts';
import type { Recording } from './recording.ts';

type Color = readonly [number, number, number];

const GRASS: readonly Color[] = [[126, 178, 84], [118, 170, 79], [109, 160, 75]];
const TUFT: Color = [88, 138, 66];
const SAND: Color = [222, 200, 142];
const WET_SAND: Color = [184, 163, 116];
const FOAM: Color = [196, 232, 226];
const LAKE: readonly Color[] = [[92, 178, 184], [70, 156, 172], [52, 132, 156], [40, 110, 138]];
const FLOWERS: readonly Color[] = [[250, 240, 200], [240, 190, 90], [214, 150, 200]];

const TUFT_ROWS = ['.....x', '.x.x.x', '..xxx.'];

/** Número entre 0 y 1 que solo depende de la posición. */
function hash(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
}

/** Ruido suave para que la hierba tenga manchas. */
function patches(x: number, y: number, size: number): number {
  const cx = Math.floor(x / size);
  const cy = Math.floor(y / size);
  const tx = x / size - cx;
  const ty = y / size - cy;
  const top = hash(cx, cy) * (1 - tx) + hash(cx + 1, cy) * tx;
  const bottom = hash(cx, cy + 1) * (1 - tx) + hash(cx + 1, cy + 1) * tx;
  return top * (1 - ty) + bottom * ty;
}

/** Distancia de cada casilla a la orilla: positiva en el agua y negativa en tierra, con un tope. */
function shoreDistance({ width, height, terrain, water }: Recording['map']): Float32Array {
  const limit = 5;
  const distance = new Float32Array(width * height);
  const isWater = (x: number, y: number) => terrain[y * width + x] === water;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const own = isWater(x, y);
      let nearest = limit;
      for (let ny = Math.max(0, y - limit); ny <= Math.min(height - 1, y + limit); ny++) {
        for (let nx = Math.max(0, x - limit); nx <= Math.min(width - 1, x + limit); nx++) {
          if (isWater(nx, ny) !== own) nearest = Math.min(nearest, Math.hypot(nx - x, ny - y));
        }
      }
      distance[y * width + x] = (own ? 1 : -1) * (nearest - 0.5);
    }
  }
  return distance;
}

/** Pinta el suelo entero una sola vez. Las orillas se curvan mezclando las casillas vecinas. */
export function paintTerrain(map: Recording['map']): HTMLCanvasElement {
  const { width, height } = map;
  const distance = shoreDistance(map);
  const [canvas, context] = createCanvas(width * TILE, height * TILE);
  const image = context.createImageData(canvas.width, canvas.height);
  const at = (x: number, y: number) =>
    distance[Math.min(Math.max(y, 0), height - 1) * width + Math.min(Math.max(x, 0), width - 1)] ?? 0;

  for (let py = 0; py < canvas.height; py++) {
    const gy = (py + 0.5) / TILE - 0.5;
    const cy = Math.floor(gy);
    const ty = gy - cy;
    for (let px = 0; px < canvas.width; px++) {
      const gx = (px + 0.5) / TILE - 0.5;
      const cx = Math.floor(gx);
      const tx = gx - cx;
      const shore =
        (at(cx, cy) * (1 - tx) + at(cx + 1, cy) * tx) * (1 - ty) +
        (at(cx, cy + 1) * (1 - tx) + at(cx + 1, cy + 1) * tx) * ty;
      const color = pixelColor(px, py, shore);
      const offset = (py * canvas.width + px) * 4;
      image.data[offset] = color[0];
      image.data[offset + 1] = color[1];
      image.data[offset + 2] = color[2];
      image.data[offset + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

function pixelColor(x: number, y: number, shore: number): Color {
  const grain = hash(x, y);
  if (shore > 0) {
    if (shore < 0.09) return FOAM;
    const depth = shore * 0.9 + (grain - 0.5) * 0.35;
    return LAKE[Math.min(LAKE.length - 1, Math.max(0, Math.floor(depth)))] ?? FOAM;
  }
  if (shore > -0.08) return WET_SAND;
  if (shore > -0.24 + (grain - 0.5) * 0.06) return SAND;
  // Matas y flores: dibujos pequeños colocados en una rejilla de 8 píxeles.
  const col = Math.floor(x / 8);
  const row = Math.floor(y / 8);
  const kind = hash(col + 1000, row);
  const lx = x % 8;
  const ly = y % 8;
  if (kind < 0.1 && ly >= 2 && TUFT_ROWS[ly - 2]?.[lx] === 'x') return TUFT;
  if (kind > 0.985 && ((lx === 3 && ly >= 2 && ly <= 4) || (ly === 3 && lx >= 2 && lx <= 4))) {
    return lx === 3 && ly === 3 ? (FLOWERS[1] as Color) : (FLOWERS[Math.floor(hash(col, row) * 3)] as Color);
  }
  const tone = patches(x, y, 72) * 0.75 + patches(x, y, 20) * 0.25 + (grain - 0.5) * 0.08;
  return GRASS[tone < 0.42 ? 0 : tone < 0.6 ? 1 : 2] as Color;
}
