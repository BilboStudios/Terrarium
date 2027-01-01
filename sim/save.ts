import { placeAnimals } from './animals.ts';
import type { WorldMap } from './map.ts';
import { plantTrees } from './trees.ts';
import { WORLD_VERSION, type World } from './world.ts';

type SavedState = Record<string, unknown>;

/** Convierte un estado de la versión N, que es su posición más uno, a la N + 1. */
export type Migration = (state: SavedState) => SavedState;

/** Añade aquí una migración por cada cambio de `WORLD_VERSION`, sin tocar las anteriores. */
const MIGRATIONS: readonly Migration[] = [
  // 1 → 2: aparecen los habitantes. Los mundos anteriores estaban vacíos y siguen así.
  (state) => ({ ...state, people: [], nextPersonId: 1 }),
  // 2 → 3: aparece el registro de sucesos. Lo ocurrido antes no quedó apuntado.
  (state) => ({ ...state, events: [] }),
  // 3 → 4: los habitantes deciden qué hacer.
  (state) => ({ ...state, people: mapPeople(state, (person) => ({ ...person, activity: null, decision: null })) }),
  // 4 → 5: tienen hambre y sueño, y pueden morir. Empiezan saciados y descansados.
  (state) => ({
    ...state,
    people: mapPeople(state, (person) => ({ ...person, hunger: 0, tiredness: 0, starving: null })),
    dead: [],
  }),
  // 5 → 6: se caen bien o mal. Nadie conoce a nadie todavía.
  (state) => {
    const change = (person: SavedState) => ({ ...person, target: null, relations: [] });
    return { ...state, people: mapPeople(state, change), dead: mapPeople(state, change, 'dead') };
  },
  // 6 → 7: hay parejas, hijos y vejez. De los que ya estaban no se conoce la familia.
  (state) => {
    const family = { mother: null, father: null, partner: null, pregnancy: null, carer: null };
    const change = (person: SavedState) => ({ ...person, ...family });
    return { ...state, people: mapPeople(state, change), dead: mapPeople(state, change, 'dead') };
  },
  // 7 → 8: hay árboles, leña y hogueras. Los árboles crecen donde había hierba, sin quitar nada.
  (state) => {
    const change = (person: SavedState) => ({ ...person, wood: 0 });
    const trees = plantTrees(state['seed'] as number, state['map'] as WorldMap, {
      groves: 16,
      treesPerGrove: 9,
      groveRadius: 4,
      maxWood: 6,
      stepsPerWood: 144,
    });
    return { ...state, trees, fires: [], people: mapPeople(state, change), dead: mapPeople(state, change, 'dead') };
  },
  // 8 → 9: las parejas construyen chozas. Nadie tiene todavía.
  (state) => ({ ...state, huts: [] }),
  // 9 → 10: se ganan motes. Nadie tiene todavía.
  (state) => {
    const change = (person: SavedState) => ({ ...person, nickname: null });
    return { ...state, people: mapPeople(state, change), dead: mapPeople(state, change, 'dead') };
  },
  // 10 → 11: hay conejos y ciervos. Aparecen por la hierba, sin quitar nada.
  (state) => {
    const change = (person: SavedState) => ({ ...person, prey: null });
    const animals = placeAnimals(
      state['seed'] as number,
      state['map'] as WorldMap,
      { rabbit: { groups: 10, perGroup: 3, growingDays: 4 }, deer: { groups: 3, perGroup: 4, growingDays: 12 } },
      state['step'] as number,
    );
    return {
      ...state,
      animals,
      nextAnimalId: animals.length + 1,
      people: mapPeople(state, change),
      dead: mapPeople(state, change, 'dead'),
    };
  },
  // 11 → 12: se pueden pedir habitantes desde fuera. Nadie ha pedido ninguno todavía.
  (state) => {
    const change = (person: SavedState) => ({ ...person, look: null });
    return { ...state, guests: [], people: mapPeople(state, change), dead: mapPeople(state, change, 'dead') };
  },
];

function mapPeople(
  state: SavedState,
  change: (person: SavedState) => SavedState,
  list: 'people' | 'dead' = 'people',
): SavedState[] {
  return (state[list] as SavedState[]).map(change);
}

export function serializeWorld(world: World): string {
  return JSON.stringify(world);
}

export function deserializeWorld(text: string): World {
  return migrate(JSON.parse(text), MIGRATIONS, WORLD_VERSION) as unknown as World;
}

export function migrate(state: unknown, migrations: readonly Migration[], target: number): SavedState {
  const version = (state as SavedState | null)?.['version'];
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    throw new Error('El archivo no contiene un mundo guardado');
  }
  if (version > target) {
    throw new Error(`El mundo es de la versión ${version} y este código solo llega a la ${target}`);
  }
  let current = state as SavedState;
  for (let from = version; from < target; from++) {
    const migration = migrations[from - 1];
    if (!migration) throw new Error(`Falta la migración de la versión ${from} a la ${from + 1}`);
    current = { ...migration(current), version: from + 1 };
  }
  return current;
}
