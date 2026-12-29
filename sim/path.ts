import { isWalkable, type WorldMap } from './map.ts';

const STRAIGHT = 10;
const DIAGONAL = 14;
/** Las prioridades llevan la casilla dentro, para que los empates se resuelvan siempre igual. */
const CELL_LIMIT = 2 ** 20;

// Memoria de trabajo que se reutiliza entre búsquedas, porque se hacen miles.
// `seen` y `done` guardan el número de la búsqueda, así que no hay que vaciarlos.
let costs = new Int32Array(0);
let previous = new Int32Array(0);
let seen = new Uint32Array(0);
let done = new Uint32Array(0);
let search = 0;

function startSearch(cells: number): void {
  if (seen.length < cells || search === 2 ** 32 - 1) {
    costs = new Int32Array(cells);
    previous = new Int32Array(cells);
    seen = new Uint32Array(cells);
    done = new Uint32Array(cells);
    search = 0;
  }
  search++;
}

/**
 * Camino más corto entre dos casillas (A*), sin la de salida y con la de llegada.
 * Devuelve null si no se puede llegar.
 */
export function findPath(map: WorldMap, from: number, to: number): number[] | null {
  if (!isWalkable(map, to)) return null;
  if (from === to) return [];
  const { width, height } = map;
  const toX = to % width;
  const toY = Math.floor(to / width);
  const estimate = (cell: number) => {
    const dx = Math.abs((cell % width) - toX);
    const dy = Math.abs(Math.floor(cell / width) - toY);
    return STRAIGHT * Math.max(dx, dy) + (DIAGONAL - STRAIGHT) * Math.min(dx, dy);
  };
  startSearch(width * height);
  costs[from] = 0;
  seen[from] = search;
  const queue = [estimate(from) * CELL_LIMIT + from];

  while (queue.length > 0) {
    const cell = popSmallest(queue) % CELL_LIMIT;
    if (cell === to) return tracePath(from, to);
    if (done[cell] === search) continue;
    done[cell] = search;
    const cost = costs[cell] as number;
    const x = cell % width;
    const y = Math.floor(cell / width);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nextX = x + dx;
        const nextY = y + dy;
        if ((dx === 0 && dy === 0) || nextX < 0 || nextX >= width || nextY < 0 || nextY >= height) continue;
        const next = nextY * width + nextX;
        if (done[next] === search || !isWalkable(map, next)) continue;
        const diagonal = dx !== 0 && dy !== 0;
        // En diagonal no se puede rozar una esquina de agua.
        if (diagonal && !(isWalkable(map, y * width + nextX) && isWalkable(map, nextY * width + x))) continue;
        const nextCost = cost + (diagonal ? DIAGONAL : STRAIGHT);
        if (seen[next] === search && nextCost >= (costs[next] as number)) continue;
        seen[next] = search;
        costs[next] = nextCost;
        previous[next] = cell;
        push(queue, (nextCost + estimate(next)) * CELL_LIMIT + next);
      }
    }
  }
  return null;
}

function tracePath(from: number, to: number): number[] {
  const path: number[] = [];
  for (let cell = to; cell !== from; cell = previous[cell] as number) path.push(cell);
  return path.reverse();
}

// Montículo binario: `heap[0]` es siempre el menor.

function push(heap: number[], value: number): void {
  let index = heap.length;
  while (index > 0) {
    const parent = (index - 1) >> 1;
    if ((heap[parent] as number) <= value) break;
    heap[index] = heap[parent] as number;
    index = parent;
  }
  heap[index] = value;
}

function popSmallest(heap: number[]): number {
  const smallest = heap[0] as number;
  const last = heap.pop() as number;
  if (heap.length === 0) return smallest;
  let index = 0;
  for (;;) {
    let child = index * 2 + 1;
    if (child >= heap.length) break;
    if (child + 1 < heap.length && (heap[child + 1] as number) < (heap[child] as number)) child++;
    if ((heap[child] as number) >= last) break;
    heap[index] = heap[child] as number;
    index = child;
  }
  heap[index] = last;
  return smallest;
}
