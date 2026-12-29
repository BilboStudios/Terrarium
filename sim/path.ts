import { isWalkable, type WorldMap } from './map.ts';

const STRAIGHT = 10;
const DIAGONAL = 14;
/** Las prioridades llevan la casilla dentro, para que los empates se resuelvan siempre igual. */
const CELL_LIMIT = 2 ** 20;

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
  const costs = new Map([[from, 0]]);
  const previous = new Map<number, number>();
  const done = new Set<number>();
  const queue = [estimate(from) * CELL_LIMIT + from];

  while (queue.length > 0) {
    const cell = popSmallest(queue) % CELL_LIMIT;
    if (cell === to) return tracePath(previous, from, to);
    if (done.has(cell)) continue;
    done.add(cell);
    const cost = costs.get(cell) ?? 0;
    const x = cell % width;
    const y = Math.floor(cell / width);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nextX = x + dx;
        const nextY = y + dy;
        if ((dx === 0 && dy === 0) || nextX < 0 || nextX >= width || nextY < 0 || nextY >= height) continue;
        const next = nextY * width + nextX;
        if (done.has(next) || !isWalkable(map, next)) continue;
        const diagonal = dx !== 0 && dy !== 0;
        // En diagonal no se puede rozar una esquina de agua.
        if (diagonal && !(isWalkable(map, y * width + nextX) && isWalkable(map, nextY * width + x))) continue;
        const nextCost = cost + (diagonal ? DIAGONAL : STRAIGHT);
        if (nextCost >= (costs.get(next) ?? Infinity)) continue;
        costs.set(next, nextCost);
        previous.set(next, cell);
        push(queue, (nextCost + estimate(next)) * CELL_LIMIT + next);
      }
    }
  }
  return null;
}

function tracePath(previous: Map<number, number>, from: number, to: number): number[] {
  const path: number[] = [];
  for (let cell = to; cell !== from; cell = previous.get(cell) as number) path.push(cell);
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
